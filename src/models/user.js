const mongoStore = require('../storage/mongoStore');

const toDate = (value, fallback) => value ? new Date(value) : fallback;

class User {
    constructor(data) {
        this.userChatId = data.userChatId === undefined || data.userChatId === null
            ? data.userChatId
            : String(data.userChatId);
        this.telegramUserId = data.telegramUserId ?? data.id ?? this.userChatId;
        this.username = data.username || null;
        this.firstName = data.firstName ?? data.first_name ?? null;
        this.lastName = data.lastName ?? data.last_name ?? null;
        this.languageCode = data.languageCode ?? data.language_code ?? null;
        this.isPremium = data.isPremium ?? data.is_premium ?? false;
        this.isBot = data.isBot ?? data.is_bot ?? false;
        this.createdAt = toDate(data.createdAt, new Date());
        this.updatedAt = toDate(data.updatedAt, this.createdAt);
        this.lastSeenAt = toDate(data.lastSeenAt, this.updatedAt);
    }

    async save() {
        if (this.userChatId === undefined || this.userChatId === null || this.userChatId === '') {
            throw new Error('Cannot save a user without a Telegram chat ID.');
        }

        this.updatedAt = new Date();
        this.lastSeenAt = this.updatedAt;
        Object.assign(this, await mongoStore.save('users', 'userChatId', this));
        this.createdAt = toDate(this.createdAt, new Date());
        this.updatedAt = toDate(this.updatedAt, new Date());
        this.lastSeenAt = toDate(this.lastSeenAt, this.updatedAt);
        return this;
    }

    toJSON() {
        return { ...this };
    }

    toObject() {
        return { ...this };
    }

    static async findOne(query) {
        const record = await mongoStore.findOne('users', query);
        return record ? Object.assign(Object.create(User.prototype), record, {
            createdAt: toDate(record.createdAt, new Date()),
            updatedAt: toDate(record.updatedAt, new Date()),
            lastSeenAt: toDate(record.lastSeenAt, new Date())
        }) : null;
    }

    static async findAll() {
        return (await mongoStore.findAll('users')).map((record) => (
            Object.assign(Object.create(User.prototype), record, {
                createdAt: toDate(record.createdAt, new Date()),
                updatedAt: toDate(record.updatedAt, new Date()),
                lastSeenAt: toDate(record.lastSeenAt, new Date())
            })
        ));
    }

    static async findUser(userChatId) {
        return Boolean(await User.findOne({ userChatId }));
    }
}

class Trans {
    constructor(data) {
        this.owner = data.owner === undefined || data.owner === null ? data.owner : String(data.owner);
        this.wallet = data.wallet || null;
        this.txHashSubmitted = data.txHashSubmitted;
        this.txProcessed = data.txProcessed || false;
        this.txAmount = data.txAmount || '0';
        this.activationKey = data.activationKey || '-';
        this.keySent = data.keySent || false;
        this.createdAt = toDate(data.createdAt, new Date());
        this.updatedAt = toDate(data.updatedAt, this.createdAt);
    }

    async save() {
        if (!this.txHashSubmitted) {
            throw new Error('Cannot save a transaction without a transaction hash.');
        }

        this.updatedAt = new Date();
        Object.assign(this, await mongoStore.save('transactions', 'txHashSubmitted', this));
        this.createdAt = toDate(this.createdAt, new Date());
        this.updatedAt = toDate(this.updatedAt, new Date());
        return this;
    }

    toJSON() {
        return { ...this };
    }

    toObject() {
        return { ...this };
    }

    static async findOne(query) {
        const record = await mongoStore.findOne('transactions', query);
        return record ? Object.assign(Object.create(Trans.prototype), record, {
            createdAt: toDate(record.createdAt, new Date()),
            updatedAt: toDate(record.updatedAt, new Date())
        }) : null;
    }
}

class Block {
    constructor(data) {
        this.userChatId = data.userChatId === undefined || data.userChatId === null
            ? data.userChatId
            : String(data.userChatId);
        this.createdAt = toDate(data.createdAt, new Date());
    }

    async save() {
        Object.assign(this, await mongoStore.save('blocklist', 'userChatId', this));
        return this;
    }

    toJSON() {
        return { ...this };
    }

    static async findOne(query) {
        const record = await mongoStore.findOne('blocklist', query);
        return record ? Object.assign(Object.create(Block.prototype), record, {
            createdAt: toDate(record.createdAt, new Date())
        }) : null;
    }
}

module.exports = { User, Trans, Block };
