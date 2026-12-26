const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const test = require('node:test');
const express = require('express');

const botToken = '123456789:test-mini-app-token';
const adminId = '900001';
const users = new Map();
const messages = [];
const botDeliveries = [];

process.env.BOTTOKEN = botToken;
process.env.ADMIN_CHAT_ID = adminId;
process.env.ADMIN_TELEGRAM_USER_ID = '999999';

const addMock = (modulePath, exports) => {
    const resolved = require.resolve(modulePath);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

addMock('../src/storage/mongoStore', {
    findMessagesByUserForDay: async (start, end, limit) => {
        const latestByUser = new Map();
        const messagesForDay = messages
            .filter((message) => message.createdAt >= start && message.createdAt < end)
            .sort((a, b) => b.createdAt - a.createdAt);
        for (const message of messagesForDay) {
            if (!latestByUser.has(message.userId)) {
                latestByUser.set(message.userId, message);
            }
        }
        return [...latestByUser.values()].slice(0, limit);
    },
    findMany: async (collection, filter, options) => {
        let result = messages.filter((message) => message.userId === filter.userId);
        if (filter.createdAt?.$gte) {
            result = result.filter((message) => message.createdAt >= filter.createdAt.$gte);
        }
        result.sort((a, b) => options.sort.createdAt * (a.createdAt - b.createdAt));
        return result.slice(0, options.limit);
    },
    insertOne: async (collection, message) => {
        messages.push(message);
        return message;
    }
});

addMock('../src/bot', {
    sendMessage: async (chatId, text) => {
        botDeliveries.push({ chatId: String(chatId), text });
    }
});

class User {
    static async findOne({ userChatId }) {
        return users.get(String(userChatId)) || null;
    }

    static async findAll() {
        return [...users.values()];
    }
}

addMock('../src/models/user', { User });
addMock('../src/services/miniAppChat', {
    saveChatMessage: async (message) => {
        const saved = {
            id: `message-${messages.length + 1}`,
            ...message,
            userId: String(message.userId),
            senderId: String(message.senderId),
            createdAt: new Date()
        };
        messages.push(saved);
        return saved;
    }
});

const router = require('../src/routes/miniApp');

const createInitData = (user, fields = {}) => {
    const values = {
        auth_date: String(Math.floor(Date.now() / 1000)),
        user: JSON.stringify(user),
        ...fields
    };
    const checkString = Object.entries(values)
        .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');
    const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
    const hash = createHmac('sha256', secret).update(checkString).digest('hex');
    return new URLSearchParams({ ...values, hash }).toString();
};

const request = (baseUrl, path, initData, options = {}) => fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
        'X-Telegram-Init-Data': initData,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
    }
});

test('Telegram Mini App authenticates users and restricts sender/admin chat access', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/miniapp', router);
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;
        const senderData = createInitData({ id: 101, first_name: 'Sender' });
        const adminData = createInitData({ id: Number(adminId), first_name: 'Admin' });

        users.set('101', { userChatId: '101', firstName: 'Sender', username: null });
        users.set('202', { userChatId: '202', firstName: 'Other', username: null });
        messages.push({
            id: 'sender-message',
            userId: '101',
            senderId: '101',
            senderType: 'user',
            text: 'Hello support',
            createdAt: new Date(Date.now() - 1000)
        });
        messages.push({
            id: 'other-message',
            userId: '202',
            senderId: '202',
            senderType: 'user',
            text: 'Other conversation',
            createdAt: new Date()
        });
        messages.push({
            id: 'orphan-message',
            userId: '303',
            senderId: '303',
            senderType: 'user',
            text: 'Profile record is missing',
            createdAt: new Date()
        });

        assert.equal((await fetch(`${baseUrl}/api/miniapp/session`)).status, 401);
        assert.equal((await request(baseUrl, '/api/miniapp/session', senderData)).status, 403);
        assert.equal((await request(baseUrl, '/api/miniapp/messages?userId=202', senderData)).status, 403);
        assert.equal((await request(baseUrl, '/api/miniapp/conversations', senderData)).status, 403);

        const adminSession = await request(baseUrl, '/api/miniapp/session', adminData).then((response) => response.json());
        assert.equal(adminSession.isAdmin, true);

        const today = new Date().toISOString().slice(0, 10);
        const inboxResponse = await request(
            baseUrl,
            `/api/miniapp/conversations?date=${today}`,
            adminData
        );
        const inbox = await inboxResponse.json();
        assert.equal(inboxResponse.status, 200);
        assert.deepEqual(
            inbox.conversations.map((conversation) => conversation.userId).sort(),
            ['101', '202', '303']
        );

        const senderLookup = await request(baseUrl, '/api/miniapp/senders/101', adminData);
        assert.equal(senderLookup.status, 200);
        assert.equal((await senderLookup.json()).sender.name, 'Sender');
        const senderWithoutProfile = await request(baseUrl, '/api/miniapp/senders/303', adminData);
        assert.equal(senderWithoutProfile.status, 200);
        assert.equal((await senderWithoutProfile.json()).sender.name, '303');
        assert.equal((await request(baseUrl, '/api/miniapp/senders/999', adminData)).status, 404);
        assert.equal((await request(baseUrl, '/api/miniapp/senders/not-a-chat-id', adminData)).status, 400);
        assert.equal((await request(baseUrl, '/api/miniapp/conversations?date=2026-02-31', adminData)).status, 400);

        const reply = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ userId: '101', text: 'We got your message.' })
        });
        assert.equal(reply.status, 201);
        assert.deepEqual(botDeliveries, [{ chatId: '101', text: 'We got your message.' }]);
        const updatedMessages = await request(baseUrl, '/api/miniapp/messages?userId=101', adminData)
            .then((response) => response.json());
        assert.deepEqual(
            updatedMessages.messages.map((message) => message.senderType),
            ['user', 'admin']
        );

        const invalidParams = new URLSearchParams(senderData);
        const originalHash = invalidParams.get('hash');
        invalidParams.set('hash', `${originalHash[0] === 'a' ? 'b' : 'a'}${originalHash.slice(1)}`);
        const invalidData = invalidParams.toString();
        assert.equal((await request(baseUrl, '/api/miniapp/session', invalidData)).status, 401);
    } finally {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});
