const express = require('express');
const mongoStore = require('../storage/mongoStore');
const { User } = require('../models/user');
const bot = require('../bot');
const { saveChatMessage } = require('../services/miniAppChat');
const { validateTelegramWebAppData } = require('../services/telegramWebApp');

const router = express.Router();
const botToken = process.env.BOTTOKEN?.trim();
const adminChatId = process.env.ADMIN_CHAT_ID?.trim();
const adminTelegramUserId = /^\d+$/.test(adminChatId || '')
    ? adminChatId
    : process.env.ADMIN_TELEGRAM_USER_ID?.trim() || '';
const maxMessageLength = 2000;
const isTelegramUserId = (value) => typeof value === 'string' && /^\d{1,20}$/.test(value);
const isAdmin = (user) => Boolean(
    adminTelegramUserId && String(user.id) === adminTelegramUserId
);
const senderSummary = (user) => ({
    userId: String(user.userChatId),
    name: [user.firstName, user.lastName].filter(Boolean).join(' ')
        || user.username
        || String(user.userChatId),
    username: user.username || ''
});
const findSenderSummary = async (userId) => {
    const user = await User.findOne({ userChatId: userId });
    if (user) {
        return senderSummary(user);
    }

    const messages = await mongoStore.findMany('miniAppMessages', { userId }, { limit: 1 });
    return messages.length > 0
        ? { userId, name: userId, username: '' }
        : null;
};

router.use((req, res, next) => {
    if (!botToken) {
        return res.status(503).json({ error: 'Mini App authentication is not configured.' });
    }

    const user = validateTelegramWebAppData(req.get('X-Telegram-Init-Data'), botToken);
    if (!user) {
        return res.status(401).json({ error: 'Open this Mini App from Telegram to continue.' });
    }

    req.telegramUser = user;
    next();
});

router.get('/session', async (req, res) => {
    const user = req.telegramUser;
    const admin = isAdmin(user);

    if (!admin) {
        return res.status(403).json({ error: 'This Mini App is available to the admin only.' });
    }

    res.json({
        user: {
            id: String(user.id),
            firstName: user.first_name || '',
            username: user.username || ''
        },
        isAdmin: true
    });
});

router.get('/conversations', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    const date = req.query.date === undefined
        ? new Date().toISOString().slice(0, 10)
        : req.query.date;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: 'Date must use YYYY-MM-DD format.' });
    }

    const start = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(start.getTime()) || start.toISOString().slice(0, 10) !== date) {
        return res.status(400).json({ error: 'Invalid date.' });
    }
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    try {
        const [latestMessages, users] = await Promise.all([
            mongoStore.findMessagesByUserForDay(start, end, 100),
            User.findAll()
        ]);
        const usersById = new Map(users.map((user) => [String(user.userChatId), user]));
        const conversations = latestMessages
            .filter((message) => message.userId !== adminTelegramUserId && isTelegramUserId(message.userId))
            .map((message) => {
                const user = usersById.get(message.userId);
                return {
                    userId: message.userId,
                    name: user
                        ? senderSummary(user).name
                        : message.userId,
                    username: user?.username || '',
                    lastMessage: message.text,
                    updatedAt: message.createdAt
                };
            });

        res.json({ conversations });
    } catch (error) {
        console.error('Failed to load Mini App conversations:', error.message);
        res.status(500).json({ error: 'Could not load conversations.' });
    }
});

router.get('/senders/:userId', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    const { userId } = req.params;
    if (!isTelegramUserId(userId) || userId === adminTelegramUserId) {
        return res.status(400).json({ error: 'Enter a valid sender chat ID.' });
    }

    try {
        const sender = await findSenderSummary(userId);
        if (!sender) {
            return res.status(404).json({ error: 'No sender was found for that chat ID.' });
        }

        res.json({ sender });
    } catch (error) {
        console.error('Failed to find Mini App chat sender:', error.message);
        res.status(500).json({ error: 'Could not find sender.' });
    }
});

router.get('/messages', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    const userId = typeof req.query.userId === 'string' ? req.query.userId : '';

    if (!isTelegramUserId(userId) || userId === adminTelegramUserId) {
        return res.status(400).json({ error: 'A valid conversation is required.' });
    }

    const after = req.query.after;
    let afterDate;
    if (after !== undefined) {
        const timestamp = typeof after === 'string' ? Date.parse(after) : NaN;
        if (!Number.isFinite(timestamp)) {
            return res.status(400).json({ error: 'Invalid message cursor.' });
        }
        afterDate = new Date(timestamp);
    }

    try {
        if (!await findSenderSummary(userId)) {
            return res.status(404).json({ error: 'Sender not found.' });
        }

        const filter = { userId };
        if (afterDate) {
            filter.createdAt = { $gte: afterDate };
        }

        const messages = await mongoStore.findMany('miniAppMessages', filter, {
            sort: { createdAt: afterDate ? 1 : -1 },
            limit: 100
        });
        if (!afterDate) {
            messages.reverse();
        }
        res.json({ messages });
    } catch (error) {
        console.error('Failed to load Mini App messages:', error.message);
        res.status(500).json({ error: 'Could not load messages.' });
    }
});

router.post('/messages', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const userId = typeof body.userId === 'string' ? body.userId : '';
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!isTelegramUserId(userId) || userId === adminTelegramUserId) {
        return res.status(400).json({ error: 'A valid conversation is required.' });
    }
    if (!text || text.length > maxMessageLength) {
        return res.status(400).json({ error: `Messages must be 1-${maxMessageLength} characters.` });
    }

    try {
        if (!await findSenderSummary(userId)) {
            return res.status(404).json({ error: 'Sender not found.' });
        }

        try {
            await bot.sendMessage(userId, text);
        } catch (error) {
            console.error('Failed to deliver Mini App message to sender:', error.message);
            return res.status(502).json({ error: 'Could not deliver the message to the sender.' });
        }

        let message;
        try {
            message = await saveChatMessage({
                userId,
                senderId: req.telegramUser.id,
                senderType: 'admin',
                text
            });
        } catch (error) {
            console.error('Delivered Mini App message but failed to save it:', error.message);
            return res.status(500).json({ error: 'The message was delivered but could not be saved to chat history.' });
        }
        res.status(201).json({ message });
    } catch (error) {
        console.error('Failed to send Mini App message:', error.message);
        res.status(500).json({ error: 'Could not send message.' });
    }
});

module.exports = router;
