const express = require('express');
const bot = require('../bot');
const validator = require('validator');
const { User, Trans } = require('../models/user');

const router = express.Router();

router.post("/saveUser", async (req, res) => {

    //const url = req.protocol + '://' + req.get('host')
    //console.log(url)
    //const user = new User(req.body)
    //console.log(user)
    //const exist = await User.findOne({ "userChatId": req.body.userChatId })
    const exist = await User.findOne(req.body)
    console.log("exist : " + exist)
    if (!exist) {
        try {
            const user = new User(req.body)
            await user.save()
            res.status(200).send({ msg: "New user saved!", status: "OK" })
        }
        catch (e) {
            console.log(e)
            res.status(400).send({ msg: e.message, status: "error" })
        }
    } else {
        res.status(200).send({ msg: "User Exist!", status: "OK" })
    }

})

router.post("/validateKey", async (req, res) => {
    const keyExist = await Trans.findOne(req.body)
    try {
        if (keyExist) {
            res.status(200).send({ msg: "valid key", status: "OK" })
        } else {
            res.status(200).send({ msg: "invalid key", status: "OK" })
        }
    }
    catch (e) {
        res.status(400).send({ msg: e.message, status: "error" })
    }

})

router.post("/sendUSDT", async (req, res) => {
    const trans = await Trans.findOne({ "activationKey": req.body.activationKey })
    try {
        if (!validator.isEthereumAddress(req.body.wallet)) {
            return res.status(400).send({ msg: "Enter a valid wallet address!", status: "ERR" })
        }
        if (trans) {
            if (trans.txProcessed) {
                res.status(200).send({ msg: "USDT for this transaction is already Claimed!", status: "OK" })
            }
            else {
                trans.wallet = req.body.wallet
                await trans.save()

                // ************** Notify Admin
                const outputmsg = JSON.stringify({ "chatId": trans.owner, "trans": trans.txHashSubmitted, "key": trans.activationKey, "wallet": req.body.wallet })
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "****************************\n")
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Flash request received from site!");
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "/process " + outputmsg);
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, req.body.wallet);
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "****************************\n")
                // ************** Notify Admin end

                res.status(200).send({ msg: "Please wait few minutes ,You will automatically receive flash usdt within 30 minutes..", status: "OK" })
            }
        } else {
            res.status(400).send({ msg: "Invalid input!", status: "ERR" })
        }

    } catch (e) {
        console.log(e)
        res.status(400).send({ msg: "Server Error", status: "ERR" })
    }
})

module.exports = router