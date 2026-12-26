const { createHmac, timingSafeEqual } = require('crypto');

const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

const validateTelegramWebAppData = (initData, botToken, now = Date.now()) => {
    if (typeof initData !== 'string' || initData.length === 0 || initData.length > 10_000 || !botToken) {
        return null;
    }

    const params = new URLSearchParams(initData);
    const entries = [...params.entries()];
    const values = new Map();
    for (const [key, value] of entries) {
        if (values.has(key)) {
            return null;
        }
        values.set(key, value);
    }

    const receivedHash = values.get('hash');
    const authDate = Number(values.get('auth_date'));
    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)
        || !Number.isSafeInteger(authDate) || authDate <= 0) {
        return null;
    }

    const dataCheckString = entries
        .filter(([key]) => key !== 'hash' && key !== 'signature')
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');
    const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
    const expectedHash = createHmac('sha256', secretKey).update(dataCheckString).digest();
    const providedHash = Buffer.from(receivedHash, 'hex');
    if (providedHash.length !== expectedHash.length || !timingSafeEqual(providedHash, expectedHash)) {
        return null;
    }

    const nowSeconds = Math.floor(now / 1000);
    if (authDate > nowSeconds + 30 || nowSeconds - authDate > MAX_AUTH_AGE_SECONDS) {
        return null;
    }

    let user;
    try {
        user = JSON.parse(values.get('user'));
    } catch {
        return null;
    }

    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
        return null;
    }

    return user;
};

module.exports = { validateTelegramWebAppData };
