const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const test = require('node:test');
const express = require('express');

const botToken = '123456789:test-mini-app-token';
const adminId = '900001';
const botDeliveries = [];
let failDelivery = false;

process.env.BOTTOKEN = botToken;
process.env.ADMIN_CHAT_ID = adminId;
process.env.ADMIN_TELEGRAM_USER_ID = '999999';

const addMock = (modulePath, exports) => {
    const resolved = require.resolve(modulePath);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

addMock('../src/bot', {
    sendMessage: async (chatId, text) => {
        if (failDelivery) {
            throw new Error('Telegram delivery failed');
        }
        const delivery = { chatId: String(chatId), text, message_id: botDeliveries.length + 1 };
        botDeliveries.push(delivery);
        return delivery;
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

test('Mini App authenticates the admin and sends replies through the bot', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/miniapp', router);
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;
        const senderData = createInitData({ id: 101, first_name: 'Sender' });
        const adminData = createInitData({ id: Number(adminId), first_name: 'Admin' });

        assert.equal((await fetch(`${baseUrl}/api/miniapp/session`)).status, 401);
        assert.equal((await request(baseUrl, '/api/miniapp/session', senderData)).status, 403);
        assert.equal((await request(baseUrl, '/api/miniapp/messages', senderData, {
            method: 'POST',
            body: JSON.stringify({ chatId: '101', text: 'Not allowed' })
        })).status, 403);

        const sessionResponse = await request(baseUrl, '/api/miniapp/session', adminData);
        assert.equal(sessionResponse.status, 200);
        assert.equal((await sessionResponse.json()).isAdmin, true);

        const sendResponse = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ chatId: '101', text: 'We got your message.' })
        });
        assert.equal(sendResponse.status, 200);
        assert.deepEqual(botDeliveries, [{
            chatId: '101',
            text: 'We got your message.',
            message_id: 1
        }]);

        const invalidId = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ chatId: '900001', text: 'Do not send to admin' })
        });
        assert.equal(invalidId.status, 400);

        const emptyMessage = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ chatId: '101', text: '  ' })
        });
        assert.equal(emptyMessage.status, 400);

        failDelivery = true;
        const failedSend = await request(baseUrl, '/api/miniapp/messages', adminData, {
            method: 'POST',
            body: JSON.stringify({ chatId: '202', text: 'A message that cannot be delivered' })
        });
        assert.equal(failedSend.status, 502);
        assert.match((await failedSend.json()).error, /could not deliver/i);
        failDelivery = false;

        const invalidParams = new URLSearchParams(adminData);
        const originalHash = invalidParams.get('hash');
        invalidParams.set('hash', `${originalHash[0] === 'a' ? 'b' : 'a'}${originalHash.slice(1)}`);
        assert.equal((await request(baseUrl, '/api/miniapp/session', invalidParams.toString())).status, 401);
    } finally {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});
