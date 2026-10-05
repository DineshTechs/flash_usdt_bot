const crypto = require('crypto');


const key = async () => {

    try {
        const activationKey = await crypto.randomBytes(10).toString('hex').toUpperCase();
        console.log(activationKey)
        return activationKey
        //next()
        //req.key = activationKey
        //res.status(200).send({ status: "success", msg: "Saved!", key: activationKey })

    } catch (e) {

        console.log(e.message)
        return e.message
        //res.status(400).send({ status: "error", msg: e.message })

    }

}

module.exports = { key }