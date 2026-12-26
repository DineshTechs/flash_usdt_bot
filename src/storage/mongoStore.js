const fs = require('fs/promises');
const path = require('path');
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI?.trim();
const databaseName = process.env.MONGODB_DATABASE?.trim() || 'telegram_flash_bot';
let clientPromise;

const canonicalize = (field, value) => (
    ['userChatId', 'owner'].includes(field) && value !== undefined && value !== null
        ? String(value)
        : value
);

const normalizeQuery = (query) => Object.fromEntries(
    Object.entries(query).map(([key, value]) => [key, canonicalize(key, value)])
);

const withoutMongoId = (record) => {
    if (!record) {
        return null;
    }

    const { _id, ...data } = record;
    return data;
};

const getDatabase = async () => {
    if (!mongoUri) {
        throw new Error('MONGODB_URI is not set.');
    }

    if (!clientPromise) {
        const client = new MongoClient(mongoUri);
        clientPromise = client.connect()
            .then(async () => {
                const database = client.db(databaseName);
                await Promise.all([
                    database.collection('users').createIndex({ userChatId: 1 }, { unique: true }),
                    database.collection('transactions').createIndex({ txHashSubmitted: 1 }, { unique: true }),
                    database.collection('blocklist').createIndex({ userChatId: 1 }, { unique: true }),
                    database.collection('miniAppMessages').createIndex({ id: 1 }, { unique: true }),
                    database.collection('miniAppMessages').createIndex({ userId: 1, createdAt: 1 }),
                    database.collection('miniAppMessages').createIndex({ createdAt: -1 })
                ]);
                return database;
            })
            .catch(async (error) => {
                clientPromise = undefined;
                await client.close().catch((closeError) => {
                    console.error('Failed to close MongoDB client after a connection error:', closeError.name);
                });
                throw error;
            });
    }

    return clientPromise;
};

const connect = async () => {
    await getDatabase();
};

const findOne = async (collection, query) => {
    const database = await getDatabase();
    return withoutMongoId(await database.collection(collection).findOne(normalizeQuery(query)));
};

const findAll = async (collection) => {
    const database = await getDatabase();
    const records = await database.collection(collection).find().toArray();
    return records.map(withoutMongoId);
};

const findMany = async (collection, query, options = {}) => {
    const database = await getDatabase();
    let cursor = database.collection(collection).find(query);
    if (options.sort) {
        cursor = cursor.sort(options.sort);
    }
    if (options.limit) {
        cursor = cursor.limit(options.limit);
    }
    return (await cursor.toArray()).map(withoutMongoId);
};

const findMessagesByUserForDay = async (start, end, limit = 100) => {
    const database = await getDatabase();
    const messages = await database.collection('miniAppMessages').aggregate([
        { $match: { createdAt: { $gte: start, $lt: end } } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: '$userId', message: { $first: '$$ROOT' } } },
        { $sort: { 'message.createdAt': -1 } },
        { $limit: limit },
        { $replaceRoot: { newRoot: '$message' } }
    ]).toArray();
    return messages.map(withoutMongoId);
};

const insertOne = async (collection, record) => {
    const database = await getDatabase();
    await database.collection(collection).insertOne(record);
    return record;
};

const save = async (collection, keyField, record) => {
    const database = await getDatabase();
    const key = canonicalize(keyField, record[keyField]);
    if (key === undefined || key === null || key === '') {
        throw new Error(`Cannot save a ${collection} record without ${keyField}.`);
    }

    const { createdAt, ...fields } = record;
    const filter = { [keyField]: key };
    const update = {
        $set: { ...fields, [keyField]: key },
        $setOnInsert: { createdAt }
    };
    const collectionStore = database.collection(collection);

    try {
        await collectionStore.updateOne(filter, update, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) {
            throw error;
        }

        await collectionStore.updateOne(filter, { $set: { ...fields, [keyField]: key } });
    }

    const savedRecord = await collectionStore.findOne(filter);
    if (!savedRecord) {
        throw new Error(`Failed to load the saved ${collection} record.`);
    }

    return withoutMongoId(savedRecord);
};

const importLegacyJson = async (legacyFilePath) => {
    const database = await getDatabase();
    const collections = ['users', 'transactions', 'blocklist'];
    const counts = await Promise.all(
        collections.map((name) => database.collection(name).countDocuments())
    );

    if (counts.some((count) => count > 0)) {
        return false;
    }

    const fullPath = path.resolve(legacyFilePath);
    const contents = await fs.readFile(fullPath, 'utf8');
    const store = JSON.parse(contents);
    if (!store || typeof store !== 'object' || Array.isArray(store)) {
        throw new Error('Invalid legacy JSON database: expected an object at the root.');
    }

    for (const name of collections) {
        if (!Array.isArray(store[name])) {
            throw new Error(`Invalid legacy JSON database: "${name}" must be an array.`);
        }
    }

    const records = {
        users: new Map(),
        transactions: new Map(),
        blocklist: new Map()
    };

    for (const record of store.users) {
        if (record.userChatId !== undefined && record.userChatId !== null) {
            const normalized = { ...record, userChatId: String(record.userChatId) };
            records.users.set(normalized.userChatId, normalized);
        }
    }
    for (const record of store.transactions) {
        if (record.txHashSubmitted) {
            const normalized = {
                ...record,
                owner: record.owner === undefined || record.owner === null ? record.owner : String(record.owner)
            };
            records.transactions.set(String(normalized.txHashSubmitted), normalized);
        }
    }
    for (const record of store.blocklist) {
        if (record.userChatId !== undefined && record.userChatId !== null) {
            const normalized = { ...record, userChatId: String(record.userChatId) };
            records.blocklist.set(normalized.userChatId, normalized);
        }
    }

    const keys = {
        users: 'userChatId',
        transactions: 'txHashSubmitted',
        blocklist: 'userChatId'
    };

    for (const name of collections) {
        const operations = [...records[name].values()].map((record) => ({
            replaceOne: {
                filter: { [keys[name]]: canonicalize(keys[name], record[keys[name]]) },
                replacement: record,
                upsert: true
            }
        }));
        if (operations.length > 0) {
            await database.collection(name).bulkWrite(operations);
        }
    }

    return true;
};

module.exports = {
    connect,
    findOne,
    findAll,
    findMany,
    findMessagesByUserForDay,
    insertOne,
    save,
    importLegacyJson
};
