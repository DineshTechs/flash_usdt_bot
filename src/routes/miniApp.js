const { randomUUID } = require('crypto');
const express = require('express');
const mongoStore = require('../storage/mongoStore');
const { User } = require('../models/user');
const { saveBotUser } = require('../services/botData');
const { validateTelegramWebAppData } = require('../services/telegramWebApp');

const router = express.Router();
const botToken = process.env.BOTTOKEN?.trim();
const adminTelegramUserId = process.env.ADMIN_TELEGRAM_USER_ID?.trim()
    || process.env.ADMIN_CHAT_ID?.trim();
const maxMessageLength = 2000;
const isTelegramUserId = (value) => typeof value === 'string' && /^\d{1,20}$/.test(value);
const isAdmin = (user) => Boolean(
    adminTelegramUserId && String(user.id) === adminTelegramUserId
);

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

    try {
        if (!admin) {
            await saveBotUser(user.id, {
                telegramUserId: user.id,
                username: user.username,
                firstName: user.first_name,
                lastName: user.last_name,
                languageCode: user.language_code,
                isPremium: user.is_premium,
                isBot: user.is_bot
            });
        }

        res.json({
            user: {
                id: String(user.id),
                firstName: user.first_name || '',
                username: user.username || ''
            },
            isAdmin: admin
        });
    } catch (error) {
        console.error('Failed to initialize the Telegram Mini App session:', error.message);
        res.status(500).json({ error: 'Could not load the Mini App session.' });
    }
});

router.get('/conversations', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    try {
        const [latestMessages, users] = await Promise.all([
            mongoStore.findLatestMessagesByUser(100),
            User.findAll()
        ]);
        const usersById = new Map(users.map((user) => [String(user.userChatId), user]));
        const conversations = latestMessages
            .filter((message) => message.userId !== adminTelegramUserId && usersById.has(message.userId))
            .map((message) => {
                const user = usersById.get(message.userId);
                return {
                    userId: message.userId,
                    name: [user.firstName, user.lastName].filter(Boolean).join(' ')
                        || user.username
                        || message.userId,
                    username: user.username || '',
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

router.get('/messages', async (req, res) => {
    const admin = isAdmin(req.telegramUser);
    const userId = admin
        ? (typeof req.query.userId === 'string' ? req.query.userId : '')
        : String(req.telegramUser.id);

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
        if (!await User.findOne({ userChatId: userId })) {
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
    const admin = isAdmin(req.telegramUser);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const userId = admin
        ? (typeof body.userId === 'string' ? body.userId : '')
        : String(req.telegramUser.id);
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!isTelegramUserId(userId) || userId === adminTelegramUserId) {
        return res.status(400).json({ error: 'A valid conversation is required.' });
    }
    if (!text || text.length > maxMessageLength) {
        return res.status(400).json({ error: `Messages must be 1-${maxMessageLength} characters.` });
    }

    try {
        if (!await User.findOne({ userChatId: userId })) {
            return res.status(404).json({ error: 'Sender not found.' });
        }

        const message = {
            id: randomUUID(),
            userId,
            senderType: admin ? 'admin' : 'user',
            senderId: String(req.telegramUser.id),
            text,
            createdAt: new Date()
        };
        await mongoStore.insertOne('miniAppMessages', message);
        res.status(201).json({ message });
    } catch (error) {
        console.error('Failed to save Mini App message:', error.message);
        res.status(500).json({ error: 'Could not send message.' });
    }
});

module.exports = router;
