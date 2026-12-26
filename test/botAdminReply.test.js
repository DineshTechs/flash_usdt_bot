const assert = require('node:assert/strict');
const test = require('node:test');

process.env.BOTTOKEN = '123456789:test-admin-reply-token';
process.env.ADMIN_CHAT_ID = '900001';
process.env.ADMIN_TELEGRAM_USER_ID = '999999';

const sentMessages = [];
const menuButtons = [];
const commandLists = [];
const callbackAnswers = [];
const handlers = new Map();
const savedUsers = [];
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

    answerCallbackQuery(callbackId, options) {
        callbackAnswers.push({ callbackId, options });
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
    saveBotUser: async (chatId, profile) => {
        savedUsers.push({ chatId, profile });
        return { result: 'saved' };
    },
    saveUserTrans: async () => {},
    genKey: async () => {}
});

require('../src/bot');
const handleMessage = handlers.get('message');
const handleCallback = handlers.get('callback_query');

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
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/start'
    });
    const adminStart = sentMessages.find((message) => message.chatId === '900001');
    assert.equal(adminStart.options.reply_markup.keyboard[0][0].text, 'Message sender by ID');

    await handleMessage({
        chat: { id: 123456 },
        from: { id: 123456, first_name: 'Sender', username: 'Sender', is_bot: false },
        text: 'I need help'
    });
    const savedSender = savedUsers.find((user) => user.chatId === 123456);
    assert.ok(savedSender);
    assert.equal(savedSender.profile.username, 'Sender');
    assert.equal(savedSender.profile.firstName, 'Sender');

    const notification = sentMessages.find((message) => (
        message.chatId === '900001' && message.text.startsWith('New message received\n')
    ));
    assert.ok(notification);
    assert.equal(
        notification.options.reply_markup.inline_keyboard[0][0].text,
        'Reply to sender'
    );
    assert.equal(
        notification.options.reply_markup.inline_keyboard[0][0].callback_data,
        'support_reply:123456'
    );
    assert.match(notification.text, /Sender chat ID: 123456/);
    assert.match(notification.text, /Telegram user ID: 123456/);
    assert.match(notification.text, /@Sender/);
    assert.match(notification.text, /I need help/);
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456'
        && message.text === 'The support team will contact you within 24-48 hours. For live support, you must be subscribed to one of our plans.'
    )));

    await handleCallback({
        id: 'callback-1',
        data: 'support_reply:123456',
        from: { id: 900001 },
        message: { chat: { id: 900001 } }
    });
    assert.ok(callbackAnswers.some((answer) => answer.callbackId === 'callback-1'));
    const callbackPrompt = sentMessages.find((message) => (
        message.chatId === '900001'
        && message.text === 'Reply to sender 123456:\nEnter your message.'
    ));
    assert.equal(callbackPrompt.options.reply_markup.force_reply, true);

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Reply from the button',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: callbackPrompt.text
        }
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '123456' && message.text === 'Reply from the button'
    )));

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Message sender by ID'
    });
    const senderIdPrompt = sentMessages.find((message) => (
        message.chatId === '900001' && message.text === 'Enter the sender chat ID you want to message.'
    ));
    assert.equal(senderIdPrompt.options.reply_markup.force_reply, true);

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '765432',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: senderIdPrompt.text
        }
    });
    const byIdPrompt = sentMessages.find((message) => (
        message.chatId === '900001'
        && message.text === 'Reply to sender 765432:\nEnter your message.'
    ));
    assert.ok(byIdPrompt);

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: 'Message sent using the ID button',
        reply_to_message: {
            from: { id: 999, is_bot: true },
            text: byIdPrompt.text
        }
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '765432' && message.text === 'Message sent using the ID button'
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

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/reply 765432 Please check your account.'
    });
    assert.ok(sentMessages.some((message) => (
        message.chatId === '765432' && message.text === 'Please check your account.'
    )));
    assert.ok(sentMessages.some((message) => (
        message.chatId === '900001' && message.text === 'Message sent to sender 765432.'
    )));

    const sentCount = sentMessages.length;
    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/reply 900001 Do not send to admin.'
    });
    assert.ok(!sentMessages.slice(sentCount).some((message) => (
        message.text === 'Do not send to admin.'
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
