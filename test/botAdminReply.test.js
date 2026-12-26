const assert = require('node:assert/strict');
const test = require('node:test');

process.env.BOTTOKEN = '123456789:test-admin-reply-token';
process.env.ADMIN_CHAT_ID = '900001';
process.env.ADMIN_TELEGRAM_USER_ID = '900001';

const sentMessages = [];
const handlers = new Map();

class TelegramBotMock {
    constructor() {
        this.handlers = handlers;
    }

    on(event, handler) {
        handlers.set(event, handler);
        return this;
    }

    setMyCommands() {
        return Promise.resolve();
    }

    setChatMenuButton() {
        return Promise.resolve();
    }

    sendMessage(chatId, text, options) {
        sentMessages.push({ chatId: String(chatId), text, options });
        return Promise.resolve({ message_id: sentMessages.length });
    }

    sendPhoto() {
        return Promise.resolve();
    }
}

const addMock = (modulePath, exports) => {
    const resolved = require.resolve(modulePath);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

addMock('node-telegram-bot-api', TelegramBotMock);
addMock('../src/models/user', { User: {}, Trans: {} });
addMock('../src/services/botData', {
    saveBotUser: async () => ({ result: 'saved' }),
    saveUserTrans: async () => {},
    genKey: async () => {}
});

require('../src/bot');
const handleMessage = handlers.get('message');

test('admin replies and /custom messages go to the sender, not back to admin', async () => {
    await handleMessage({
        chat: { id: 123456 },
        from: { id: 123456, first_name: 'Sender', is_bot: false },
        text: 'I need help'
    });

    const notification = sentMessages.find((message) => (
        message.chatId === '900001' && message.text.startsWith('New message received\n')
    ));
    assert.ok(notification);
    assert.equal(notification.options.reply_markup.force_reply.force_reply, true);
    assert.match(notification.text, /Sender chat ID: 123456/);

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Here is the answer.',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: notification.text
        }
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456' && message.text === 'Here is the answer.'
    )));

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/custom {"chatId":900001,"msg":"Custom answer"}',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: notification.text
        }
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456' && message.text === 'Custom answer'
    )));
    assert.ok(!sentMessages.some((message) => (
        message.chatId === '900001' && message.text === 'Custom answer'
    )));

    const messageCount = sentMessages.length;
    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/custom {"chatId":900001,"msg":"Do not echo"}'
    });
    assert.ok(!sentMessages.slice(messageCount).some((message) => message.text === 'Do not echo'));
});
