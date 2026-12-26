const { randomUUID } = require('crypto');
const mongoStore = require('../storage/mongoStore');

const saveChatMessage = async ({ userId, senderId, senderType, text }) => {
    const message = {
        id: randomUUID(),
        userId: String(userId),
        senderId: String(senderId),
        senderType,
        text,
        createdAt: new Date()
    };

    await mongoStore.insertOne('miniAppMessages', message);
    return message;
};

module.exports = { saveChatMessage };
