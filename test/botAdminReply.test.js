const assert = require('node:assert/strict');
const test = require('node:test');

process.env.BOTTOKEN = '123456789:test-admin-reply-token';
process.env.ADMIN_CHAT_ID = '900001';
process.env.ADMIN_TELEGRAM_USER_ID = '999999';

const sentMessages = [];
const savedChatMessages = [];
const menuButtons = [];
const commandLists = [];
const handlers = new Map();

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
addMock('../src/services/miniAppChat', {
    saveChatMessage: async (message) => {
        savedChatMessages.push(message);
    }
});

require('../src/bot');
const handleMessage = handlers.get('message');

test('admin replies and /custom messages go to the sender, not back to admin', async () => {
    assert.equal(menuButtons[0].menu_button.type, 'commands');
    assert.equal(menuButtons[1].chat_id, 900001);
    assert.equal(menuButtons[1].menu_button.type, 'web_app');
    assert.ok(commandLists.some(({ commands, options }) => (
        options.scope.type === 'chat'
        && options.scope.chat_id === 900001
        && commands.some((command) => command.command === 'app')
    )));

    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/app'
    });
    const appButton = sentMessages.find((message) => message.text === 'Open the admin support inbox:');
    assert.equal(appButton.options.reply_markup.inline_keyboard[0][0].web_app.url, 'https://blockchainsmiths.com/mini-app.html');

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
    assert.equal(savedChatMessages[0].senderType, 'user');
    assert.equal(savedChatMessages[0].userId, 123456);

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
    assert.equal(savedChatMessages[1].senderType, 'admin');
    assert.equal(savedChatMessages[1].text, 'Here is the answer.');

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
    assert.equal(savedChatMessages[2].text, 'Custom answer');

    const messageCount = sentMessages.length;
    await handleMessage({
        chat: { id: 900001 },
        from: { id: 900001, is_bot: false },
        text: '/custom {"chatId":900001,"msg":"Do not echo"}'
    });
    assert.ok(!sentMessages.slice(messageCount).some((message) => message.text === 'Do not echo'));
});
