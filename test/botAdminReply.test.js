const assert = require('node:assert/strict');
const test = require('node:test');

process.env.BOTTOKEN = '123456789:test-admin-reply-token';
process.env.ADMIN_CHAT_ID = '900001';
process.env.ADMIN_TELEGRAM_USER_ID = '999999';

const sentMessages = [];
const menuButtons = [];
const commandLists = [];
const handlers = new Map();
let failSenderNotification = false;
let failSenderReply = false;

class TelegramBotMock {
    constructor() {
        this.handlers = handlers;
    }

    on(event, handler) {
        handlers.set(event, handler);
        return this;
    }

    setMyCommands(commands, options) {
        commandLists.push({ commands, options });
        return Promise.resolve();
    }

    setChatMenuButton(options) {
        menuButtons.push(options);
        return Promise.resolve();
    }

    sendMessage(chatId, text, options) {
        if (failSenderNotification && String(chatId) === '900001'
            && text.startsWith('New message received\n')) {
            return Promise.reject(new Error('Admin chat unavailable'));
        }
        if (failSenderReply && String(chatId) === '456789') {
            return Promise.reject(new Error('Sender chat unavailable'));
        }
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

test('sender notifications prompt an admin reply and relay it only to that sender', async () => {
    assert.equal(menuButtons[0].menu_button.type, 'commands');
    assert.equal(menuButtons[1].chat_id, 900001);
    assert.equal(menuButtons[1].menu_button.type, 'commands');
    assert.ok(commandLists.some(({ commands, options }) => (
        options.scope.type === 'chat'
        && options.scope.chat_id === 900001
        && !commands.some((command) => command.command === 'app')
    )));

    await handleMessage({
        chat: { id: 123456 },
        from: { id: 123456, first_name: 'Sender', username: 'Sender', is_bot: false },
        text: 'I need help'
    });

    const notification = sentMessages.find((message) => (
        message.chatId === '900001' && message.text.startsWith('New message received\n')
    ));
    assert.ok(notification);
    assert.deepEqual(notification.options.reply_markup, {
        force_reply: true,
        input_field_placeholder: 'Reply to this sender'
    });
    assert.match(notification.text, /Sender chat ID: 123456/);
    assert.match(notification.text, /Telegram user ID: 123456/);
    assert.match(notification.text, /@Sender/);
    assert.match(notification.text, /I need help/);
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456'
        && message.text === 'The support team will contact you within 24-48 hours. For live support, you must be subscribed to one of our plans.'
    )));

    await handleMessage({
        chat: { id: 123456 },
        from: { id: 123456, first_name: 'Sender', is_bot: false },
        text: '/tx'
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456'
        && message.text === 'Transaction hash missing. Please make a transaction and submit its transaction hash.'
    )));

    failSenderNotification = true;
    await handleMessage({
        chat: { id: 456789 },
        from: { id: 456789, first_name: 'Another sender', is_bot: false },
        text: 'Can anyone help?'
    });
    failSenderNotification = false;
    assert.ok(sentMessages.some((message) => (
        message.chatId === '456789' && message.text.startsWith('We could not deliver your message to support.')
    )));

    const reply = {
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Here is the answer.',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: notification.text
        }
    };
    await handleMessage(reply);
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456' && message.text === 'Here is the answer.'
    )));
    assert.ok(sentMessages.some((message) => (
        message.chatId === '900001' && message.text === 'Reply delivered to sender 123456.'
    )));

    await handleMessage({
        ...reply,
        from: { id: 777777, is_bot: false },
        text: 'Unauthorized reply'
    });
    assert.ok(!sentMessages.some((message) => (
        message.chatId === '123456' && message.text === 'Unauthorized reply'
    )));

    failSenderReply = true;
    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Cannot reach sender',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: 'New message received\nSender chat ID: 456789\nFrom: Sender\nMessage:\nHello'
        }
    });
    failSenderReply = false;
    assert.ok(sentMessages.some((message) => (
        message.chatId === '900001' && message.text === 'Could not deliver the reply to sender 456789.'
    )));

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/custom {"chatId":123456,"msg":"Custom answer"}'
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
