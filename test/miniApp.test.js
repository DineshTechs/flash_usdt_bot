const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const test = require('node:test');
const express = require('express');

const botToken = '123456789:test-mini-app-token';
const adminId = '900001';
const users = new Map();
const messages = [];

process.env.BOTTOKEN = botToken;
process.env.ADMIN_TELEGRAM_USER_ID = adminId;

const addMock = (modulePath, exports) => {
    const resolved = require.resolve(modulePath);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

addMock('../src/storage/mongoStore', {
    findLatestMessagesByUser: async (limit) => {
        const latestByUser = new Map();
        for (const message of [...messages].sort((a, b) => b.createdAt - a.createdAt)) {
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

class User {
    static async findOne({ userChatId }) {
        return users.get(String(userChatId)) || null;
    }

    static async findAll() {
        return [...users.values()];
    }
}

addMock('../src/models/user', { User });
addMock('../src/services/botData', {
    saveBotUser: async (id, profile) => {
        const userChatId = String(id);
        users.set(userChatId, { userChatId, ...profile });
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
        const otherData = createInitData({ id: 202, first_name: 'Other' });
        const adminData = createInitData({ id: Number(adminId), first_name: 'Admin' });

        assert.equal((await fetch(`${baseUrl}/api/miniapp/session`)).status, 401);
        assert.equal((await request(baseUrl, '/api/miniapp/session', senderData)).status, 200);
        assert.equal((await request(baseUrl, '/api/miniapp/session', otherData)).status, 200);

        const sendAsSender = (data, userId, text) => request(baseUrl, '/api/miniapp/messages', data, {
            method: 'POST',
            body: JSON.stringify({ userId, text })
        });
        assert.equal((await sendAsSender(senderData, '202', 'Hello support')).status, 201);
        assert.equal((await sendAsSender(otherData, undefined, 'Other conversation')).status, 201);

        const senderMessages = await request(
            baseUrl,
            '/api/miniapp/messages?userId=202',
            senderData
        ).then((response) => response.json());
        assert.deepEqual(senderMessages.messages.map((message) => message.text), ['Hello support']);
        assert.equal((await request(baseUrl, '/api/miniapp/conversations', senderData)).status, 403);

        const adminSession = await request(baseUrl, '/api/miniapp/session', adminData).then((response) => response.json());
        assert.equal(adminSession.isAdmin, true);
        const inbox = await request(baseUrl, '/api/miniapp/conversations', adminData).then((response) => response.json());
        assert.deepEqual(
            inbox.conversations.map((conversation) => conversation.userId).sort(),
            ['101', '202']
        );

        const reply = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ userId: '101', text: 'We got your message.' })
        });
        assert.equal(reply.status, 201);
        const updatedMessages = await request(
            baseUrl,
            '/api/miniapp/messages',
            senderData
        ).then((response) => response.json());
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
