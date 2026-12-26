const express = require('express');
const bot = require('../bot');
const { validateTelegramWebAppData } = require('../services/telegramWebApp');

const router = express.Router();
const botToken = process.env.BOTTOKEN?.trim();
const adminChatId = process.env.ADMIN_CHAT_ID?.trim();
const adminTelegramUserId = /^\d+$/.test(adminChatId || '')
    ? adminChatId
    : process.env.ADMIN_TELEGRAM_USER_ID?.trim() || '';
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

router.get('/session', (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'This Mini App is available to the admin only.' });
    }

    res.json({
        user: { id: String(req.telegramUser.id) },
        isAdmin: true
    });
});

router.post('/messages', async (req, res) => {
    if (!isAdmin(req.telegramUser)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const chatId = typeof body.chatId === 'string' ? body.chatId.trim() : '';
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!/^[1-9]\d{0,19}$/.test(chatId)
        || chatId === adminTelegramUserId
        || chatId === adminChatId) {
        return res.status(400).json({ error: 'Enter a valid sender chat ID.' });
    }
    if (!text || text.length > 4096) {
        return res.status(400).json({ error: 'Messages must be 1-4096 characters.' });
    }

    try {
        const telegramMessage = await bot.sendMessage(chatId, text);
        res.status(200).json({
            status: 'OK',
            chatId,
            messageId: telegramMessage.message_id
        });
    } catch (error) {
        console.error(`Failed to forward Mini App message to chat ${chatId}:`, error.message);
        res.status(502).json({ error: 'Telegram could not deliver the message. Check the sender chat ID and ensure they have started the bot.' });
    }
});

module.exports = router;
