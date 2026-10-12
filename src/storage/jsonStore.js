const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const filePath = process.env.DATA_FILE
    ? path.resolve(process.env.DATA_FILE)
    : path.join(__dirname, '..', '..', 'data', 'database.json');

let storePromise;
let operationQueue = Promise.resolve();

const createEmptyStore = () => ({
    users: [],
    transactions: [],
    blocklist: []
});

const loadStore = () => {
    if (!storePromise) {
        storePromise = fs.readFile(filePath, 'utf8')
            .then((contents) => {
                const store = JSON.parse(contents);

                if (!store || typeof store !== 'object' || Array.isArray(store)) {
                    throw new Error('Invalid JSON database: expected an object at the root.');
                }

                for (const collection of ['users', 'transactions', 'blocklist']) {
                    if (!Array.isArray(store[collection])) {
                        throw new Error(`Invalid JSON database: "${collection}" must be an array.`);
                    }
                }

                return store;
            })
            .catch((error) => {
                if (error.code === 'ENOENT') {
                    return createEmptyStore();
                }

                throw error;
            });
    }

    return storePromise;
};

const runExclusive = (operation) => {
    const result = operationQueue.then(async () => operation(await loadStore()));
    operationQueue = result.then(() => undefined, () => undefined);
    return result;
};

const matchesQuery = (record, query) => Object.entries(query).every(([key, value]) => (
    String(record[key]) === String(value)
));

const findOne = (collection, query) => runExclusive((store) => {
    const record = store[collection].find((entry) => matchesQuery(entry, query));
    return record ? { ...record } : null;
});

const findAll = (collection) => runExclusive((store) => (
    store[collection].map((record) => ({ ...record }))
));

const save = (collection, keyField, record) => runExclusive(async (store) => {
    const records = store[collection];
    const previousRecords = records.slice();
    const key = String(record[keyField]);
    const index = records.findIndex((entry) => String(entry[keyField]) === key);
    const existing = index === -1 ? null : records[index];
    const savedRecord = {
        ...existing,
        ...record,
        createdAt: existing?.createdAt || record.createdAt,
        updatedAt: record.updatedAt
    };

    if (index === -1) {
        records.push(savedRecord);
    } else {
        records[index] = savedRecord;
    }

    const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

    try {
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.writeFile(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
        await fs.rename(temporaryPath, filePath);
    } catch (error) {
        store[collection] = previousRecords;
        await fs.rm(temporaryPath, { force: true }).catch(() => {});
        throw error;
    }

    return { ...savedRecord };
});

module.exports = { findOne, findAll, save };
