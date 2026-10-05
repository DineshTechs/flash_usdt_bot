const { User, Trans } = require('../models/user');
const { key } = require('./activationKey');

const saveBotUser = async (chatId, profile = {}) => {
    const existingUser = await User.findOne({ userChatId: chatId });
    const user = existingUser || new User({ userChatId: chatId });
    const profileFields = Object.fromEntries(
        Object.entries(profile).filter(([, value]) => value !== undefined)
    );

    Object.assign(user, profileFields);
    await user.save();

    return { result: existingUser ? 'user updated!' : 'new user saved!' };
}

const saveUserTrans = async (chatId, transaction, callback) => {
    const exist = await Trans.findOne({ "txHashSubmitted": transaction })
    if (!exist) {
        try {
            const trans = new Trans({ owner: chatId, txHashSubmitted: transaction, txProcessed: false })
            await trans.save()
            return callback(null, { "result": "transaction saved!" })
        } catch (e) {
            return callback(e, null)
        }
    } else {
        return callback({ "result": "transaction already exist!" }, null)
    }

}

const genKey = async (chatId, transaction, callback) => {
    const user = await Trans.findOne({ owner: chatId, txHashSubmitted: transaction })
    if (user) {
        try {
            //console.log("here")
            if (user.activationKey == "-") {
                user.activationKey = await key()
                await user.save()
            }
            //console.log(user.activationKey)
            return callback(null, { "result": "key Generaton successfull", "key": user.activationKey })

        } catch (e) {
            return callback(e, null)
        }

    }
    else {
        return callback({ "result": "transaction not found " }, null)
    }

}

module.exports = { saveBotUser, saveUserTrans, genKey }