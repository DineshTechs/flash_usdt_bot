const TelegramBot = require('node-telegram-bot-api');
const token = process.env.BOTTOKEN?.trim();

if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('BOTTOKEN is missing or invalid. Set it to a Telegram bot token from BotFather.');
}

const bot = new TelegramBot(token, { polling: true });
const adminChatId = process.env.ADMIN_CHAT_ID?.trim();
const adminTelegramUserId = /^\d+$/.test(adminChatId || '')
    ? adminChatId
    : process.env.ADMIN_TELEGRAM_USER_ID?.trim() || '';
const adminTelegramUserIdNumber = Number(adminTelegramUserId);
const adminCommands = /^\/(?:start|generate|support|broadcast|users|tx|send|process|reply|custom)(?:@\w+)?(?:\s|$)/;
const messageByIdButton = 'Message sender by ID';
const senderIdPromptText = 'Enter the sender chat ID you want to message.';
const botCommands = [
    { command: 'start', description: 'Get started and view available commands' },
    { command: 'generate', description: 'Get activation key instructions' },
    { command: 'tx', description: 'Submit a transaction hash for review' },
    { command: 'support', description: 'Get support contact information' }
];

bot.setMyCommands(botCommands, { scope: { type: 'all_private_chats' } })
    .then(() => console.log('Telegram command list configured for private chats.'))
    .catch((error) => {
        console.error('Failed to configure the Telegram command menu:', error.message);
    });

bot.setChatMenuButton({ menu_button: { type: 'commands' } })
    .then(() => console.log('Telegram commands menu button enabled for users.'))
    .catch((error) => {
        console.error('Failed to enable the Telegram commands menu button:', error.message);
    });

if (Number.isSafeInteger(adminTelegramUserIdNumber) && adminTelegramUserIdNumber > 0) {
    bot.setMyCommands(botCommands, { scope: { type: 'chat', chat_id: adminTelegramUserIdNumber } })
        .then(() => console.log('Admin command list configured.'))
        .catch((error) => {
            console.error('Failed to configure the admin command menu:', error.message);
        });

    bot.setChatMenuButton({
        chat_id: adminTelegramUserIdNumber,
        menu_button: { type: 'commands' }
    })
        .then(() => console.log('Admin Telegram commands menu button enabled.'))
        .catch((error) => {
            console.error('Failed to enable the admin Telegram commands menu button:', error.message);
        });
}

if (!adminChatId) {
    console.error('ADMIN_CHAT_ID is not set; incoming message notifications are disabled.');
}

bot.on('polling_error', (error) => {
    if (error.response?.statusCode === 404) {
        console.error('Telegram rejected the bot token (404). Replace BOTTOKEN with the current token from BotFather.');
        bot.stopPolling().catch((stopError) => {
            console.error('Failed to stop Telegram polling:', stopError.message);
        });
        return;
    }

    console.error('Telegram polling failed:', error.message);
});

const { User, Trans } = require('../models/user');
const path = require('path');
const { saveBotUser, saveUserTrans, genKey } = require('../services/botData');
const { transcode } = require('buffer');
const photo1Path = path.join(__dirname, 'assets', 'tx1.png');


// Listen for any kind of message. There are different kinds of
// messages.
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const messageText = msg.text || '';
    const isAdminChat = adminChatId && String(chatId) === adminChatId;
    const isAdminUser = adminTelegramUserId && String(msg.from?.id) === adminTelegramUserId;

    if (msg.from?.is_bot) {
        return;
    }

    const repliedNotification = isAdminChat && msg.reply_to_message?.from?.is_bot
        ? msg.reply_to_message.text?.match(/^New message received\nSender chat ID: (-?\d+)(?:\r?\n|$)/)
        : null;

    const repliedReplyPrompt = isAdminChat && msg.reply_to_message?.from?.is_bot
        ? msg.reply_to_message.text?.match(/^Reply to sender (-?[1-9]\d{0,19}):\nEnter your message\.$/)
        : null;
    const repliedSenderIdPrompt = isAdminChat && msg.reply_to_message?.from?.is_bot
        && msg.reply_to_message.text === senderIdPromptText;

    if (repliedSenderIdPrompt) {
        if (!isAdminUser) {
            await bot.sendMessage(chatId, 'Only the configured admin can use this button.');
            return;
        }

        const senderChatId = messageText.trim();
        if (!/^[1-9]\d{0,19}$/.test(senderChatId)
            || senderChatId === String(adminChatId)
            || senderChatId === String(adminTelegramUserId)) {
            await bot.sendMessage(chatId, 'Enter a valid sender chat ID, not the admin chat ID.');
            return;
        }

        await bot.sendMessage(
            chatId,
            `Reply to sender ${senderChatId}:\nEnter your message.`,
            {
                reply_markup: {
                    force_reply: true,
                    input_field_placeholder: 'Message to sender'
                }
            }
        );
        return;
    }

    if (repliedNotification || repliedReplyPrompt) {
        if (!adminTelegramUserId || !isAdminUser) {
            await bot.sendMessage(chatId, 'Only the configured admin can reply to sender notifications.');
            return;
        }

        const replyText = messageText.trim();
        if (!replyText) {
            await bot.sendMessage(chatId, 'Please reply with a text message.');
            return;
        }

        const senderChatId = repliedNotification
            ? repliedNotification[1]
            : repliedReplyPrompt[1];
        if (senderChatId === String(adminChatId) || senderChatId === String(adminTelegramUserId)) {
            console.error('Ignored a sender notification reply that targeted the admin chat.');
            return;
        }

        try {
            await bot.sendMessage(senderChatId, replyText);
            await bot.sendMessage(chatId, `Reply delivered to sender ${senderChatId}.`);
        } catch (error) {
            console.error(`Failed to deliver admin reply to sender ${senderChatId}:`, error.message);
            await bot.sendMessage(chatId, `Could not deliver the reply to sender ${senderChatId}.`);
        }
        return;
    }

    const isMessageByIdButton = isAdminChat && isAdminUser && messageText === messageByIdButton;
    if (isMessageByIdButton) {
        await bot.sendMessage(chatId, senderIdPromptText, {
            reply_markup: {
                force_reply: true,
                input_field_placeholder: 'Sender chat ID'
            }
        });
        return;
    }

    if (isAdminChat && !adminCommands.test(messageText)) {
        return;
    }

    try {
        await saveBotUser(chatId, {
            telegramUserId: msg.from?.id,
            username: msg.from?.username,
            firstName: msg.from?.first_name,
            lastName: msg.from?.last_name,
            languageCode: msg.from?.language_code,
            isPremium: msg.from?.is_premium,
            isBot: msg.from?.is_bot
        });
    } catch (error) {
        const errorName = error instanceof Error ? error.name : 'UnknownError';
        const errorCode = error && typeof error === 'object' && 'code' in error
            ? ` [code: ${String(error.code)}]`
            : '';
        const errorMessage = error instanceof Error
            ? error.message.replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb+srv://[redacted]@')
            : String(error);

        console.error(`Failed to save Telegram user in MongoDB (${errorName})${errorCode}: ${errorMessage}`);
    }

    let supportNotificationSent = false;
    if (adminChatId && !isAdminUser) {
        const senderName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || 'Unknown';
        const senderUsername = msg.from?.username ? `@${msg.from.username}` : 'No username';
        const messageContent = msg.text || msg.caption || '[Non-text message]';

        try {
            await bot.sendMessage(
                adminChatId,
                `New message received\nSender chat ID: ${chatId}\nTelegram user ID: ${msg.from?.id ?? 'Unknown'}\nFrom: ${senderName} (${senderUsername})\nMessage:\n${messageContent}`,
                {
                    reply_markup: {
                        inline_keyboard: [[{
                            text: 'Reply to sender',
                            callback_data: `support_reply:${chatId}`
                        }]]
                    }
                }
            );
            supportNotificationSent = true;
            console.info('Forwarded sender message to the configured admin chat.');
        } catch (error) {
            console.error('Failed to notify the bot owner about an incoming message:', error.message);
        }
    }

    const subs = messageText.substring(0, 4)
    const subs2 = messageText.substring(0, 1)
    const sendCommand = messageText.substring(0, 5)
    const processtxn = messageText.substring(0, 8)
    const custom = messageText.substring(0, 7)

    const t_message = `🔑 <b>Activation Key & Testing Update</b>
To keep server speeds blazing fast and eliminate downtime, we have introduced a <b>$9 Testing Fee</b> for activation keys.
    \n⚠️ <b>Why this change?</b>
Due to mass key generation without active subscriptions, server maintenance costs skyrocketed. To filter out abuse and focus exclusively on <b>genuine buyers</b>, free keys are no longer available.
\n🎁 <b>BONUS: 100% Credited Toward Your Subscription!</b>
Your $9 is not lost. When you upgrade to any full subscription plan, <b>the entire $9 is deducted directly from your total bill!</b>

✨ <b>What this gets you:</b>
    • ⚡ Full access with instant key delivery
    • 🚀 Dedicated, lag-free server performance
    • 🛡️ 24/7 priority customer support

<i>Test the service with zero risk—your test fee goes straight into your plan!</i>`;


    if (messageText === '/generate') {
        await bot.sendMessage(chatId, t_message + ' \n\n👉 Send 9$ to any below address to generate Activation key🔑' + ' \n\n ' +
            "*<b>BTC</b>* : 'bc1q2lcsjdn7dw6uysu5czvs0u4stu7ctunql4cw7k'\n" +
            "\n" +
            "*<b>USDT</b>* : '0x7c573Bf2Ce496f19D04E921e7e2a2E0c2A88db6c'\n" +
            "\n" +
            "*<b>USDT(trc20)</b>* : 'TVQdUJEbUmH76jCfdoFZF3qXedw5MEELmn'\n" +
            "\n" +
            "*<b>LTC</b>* : 'ltc1qrwgpv8pyaa8lxjymqxrd5tsn7mv5daxmh6xt9s'\n\n" +
            "Please submit the transaction hash in the below format \n"
            , { parse_mode: 'HTML' });

        await bot.sendPhoto(chatId, photo1Path)
        //await bot.sendPhoto(chatId, photo2Path)
        //bot.sendMessage(chatId, 'Welcome to the Flash USDT Activation Key Bot!');
        //bot.sendMessage(chatId, chatId);
    }
    else if (messageText == '/start') {
        await bot.sendMessage(chatId,
            "🚀 *Welcome to the Flash USDT Key Generator Bot!*\n" +
            "💼 Powered by flashusdtgen.com\n" +
            "🔑 This bot helps you *generate activation keys* for Flash USDT usage on our platform.\n" +
            "✨ It's quick, secure, and easy!\n\n" +
            "*Available Commands:*\n" +
            "📍 /start – Get started\n" +
            "🔐 /generate – Generate a new Flash USDT Activation Key\n" +
            "#️⃣ /tx - to submit transaction hash \nexample : *'/tx 0xc3aa134b4c6f6a50c0793be907cef6dd272218c169e689be0bda371dbc3a7375'*\n" +
            "❓ /support – To get help\n\n" +
            "💡 Use the generated key on flashusdtgen.com to activate your Flash USDT service instantly!\n"
            , {
                parse_mode: 'Markdown',
                ...(isAdminChat && isAdminUser
                    ? {
                        reply_markup: {
                            keyboard: [[{ text: messageByIdButton }]],
                            resize_keyboard: true,
                            is_persistent: true
                        }
                    }
                    : {})
            });
    }
    else if (messageText == '/support') {
        await bot.sendMessage(chatId, "📩 For any issues or support, contact us at: support@flashusdtgen.com (New)")
    }
    else if (/^\/broadcast(?:@\w+)?(?:\s|$)/.test(messageText)) {
        if (!adminChatId || String(chatId) !== adminChatId) {
            await bot.sendMessage(chatId, 'Admin Only Command!');
            return;
        }

        const broadcastMessage = messageText.replace(/^\/broadcast(?:@\w+)?\s*/, '');
        if (!broadcastMessage) {
            await bot.sendMessage(chatId, 'Usage: /broadcast your message');
            return;
        }

        if (broadcastMessage.length > 4096) {
            await bot.sendMessage(chatId, 'Message is too long. Telegram messages must be 4096 characters or fewer.');
            return;
        }

        try {
            const users = await User.findAll();
            let sent = 0;
            let failed = 0;

            for (const user of users) {
                try {
                    await bot.sendMessage(user.userChatId, broadcastMessage);
                    sent += 1;
                } catch (error) {
                    failed += 1;
                    console.error(`Broadcast delivery failed for chat ${user.userChatId}:`, error.message);
                }

                await new Promise((resolve) => setTimeout(resolve, 40));
            }

            await bot.sendMessage(chatId, `Broadcast complete.\nDelivered: ${sent}\nFailed: ${failed}`);
        } catch (error) {
            console.error('Failed to broadcast to saved bot users:', error.message);
            await bot.sendMessage(chatId, 'Could not complete the broadcast. Check the server logs.');
        }
    }
    else if (/^\/users(?:@\w+)?$/.test(messageText)) {
        if (!adminChatId || String(chatId) !== adminChatId) {
            await bot.sendMessage(chatId, 'Admin Only Command!');
            return;
        }

        try {
            const users = await User.findAll();
            const lines = users.map((user) => (
                `${String(user.userChatId).replace(/[\r\n]/g, '')} | ${user.username ? `@${String(user.username).replace(/[\r\n]/g, '')}` : 'No username'}`
            ));
            const header = `Saved users (${users.length}):\n`;
            const chunks = [];
            let chunk = header;

            for (const line of lines) {
                const nextLine = `${line}\n`;
                if (chunk.length + nextLine.length > 4000) {
                    chunks.push(chunk);
                    chunk = '';
                }
                chunk += nextLine;
            }

            if (chunk.length > 0 || chunks.length === 0) {
                chunks.push(chunk);
            }

            for (const message of chunks) {
                await bot.sendMessage(chatId, message);
            }
        } catch (error) {
            console.error('Failed to list saved bot users:', error.message);
            await bot.sendMessage(chatId, 'Could not load the saved user list. Check the server logs.');
        }
    }
    else if (/^\/tx(?:@\w+)?$/.test(messageText.trim())) {
        await bot.sendMessage(chatId, 'Transaction hash missing. Please make a transaction and submit its transaction hash.');
    }
    else if (subs == "/tx ") {
        const trans = messageText.replace("/tx ", "")
        const trxs = await Trans.findOne({ "txHashSubmitted": trans })
        if (trxs) {
            if (trxs.txProcessed) {
                await bot.sendMessage(chatId, "This transaction is already claimed!")
            }
        }
        else if (messageText.length == 68 || messageText.length == 70) {
            await bot.sendMessage(chatId, "🕐 Processing your transaction...\n" +
                "⛓️ May take ~5 mins (or more if the network’s busy).\n"
                + "✅ We’ll notify you once it’s done!");
            //const outputFormat = JSON.stringify({ "id": chatId, "tx": trans, "key": " KEY HERE " })
            const outputFormat = JSON.stringify({ "id": chatId, "tx": trans })
            const outputFormat2 = JSON.stringify({ "id": chatId, "tx": trans, "key": "Invalid Transaction Hash Submitted!" })

            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Transaction Received!")
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, messageText.replace("/tx ", ""))
            // await bot.sendMessage(process.env.ADMIN_CHAT_ID, " /gen " + outputFormat)
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "/send " + outputFormat2);
            //await bot.sendMessage(process.env.ADMIN_CHAT_ID, " /send " + outputFormat)


            // Save User transaction
            try {
                await saveUserTrans(chatId, trans, async (err, res) => {
                    if (err) {
                        console.log(err)
                    } else {
                        console.log(res.result)
                    }
                })
            } catch (e) {
                console.log(e.message)
            }
            //Save user end!

        }
        // else if (messageText.length == 70) {
        //     await bot.sendMessage(chatId, "🕐 Processing your transaction...\n" +
        //         "⛓️ May take ~5 mins (or more if the network’s busy).\n"
        //         + "✅ We’ll notify you once it’s done!");
        //     const outputFormat = JSON.stringify({ "id": chatId, "key": " KEY HERE " })

        //     await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Transaction Received!")
        //     await bot.sendMessage(process.env.ADMIN_CHAT_ID, messageText.replace("/tx ", ""))
        //     await bot.sendMessage(process.env.ADMIN_CHAT_ID, " /send " + outputFormat)
        // }
        else {
            await bot.sendMessage(chatId, "Invalid Transaction hash!");
        }
    }
    // else if (/^\/gen(?:@\w+)?(?:\s|$)/.test(messageText)) {

    //     if (chatId != process.env.ADMIN_CHAT_ID) {
    //         await bot.sendMessage(chatId, "Admin Only Command!");
    //     }
    //     else {
    //         const payload = messageText.replace(/^\/gen(?:@\w+)?\s*/, "");
    //         let json;

    //         try {
    //             json = JSON.parse(payload);
    //         } catch (error) {
    //             console.error('Invalid /gen JSON payload:', error.message);
    //             await bot.sendMessage(chatId, 'Invalid /gen payload. Expected: /gen {"id":123,"tx":"transaction hash"}');
    //             return;
    //         }

    //         if (!json || typeof json !== 'object' || Array.isArray(json)
    //             || json.id === undefined || json.id === null
    //             || typeof json.tx !== 'string' || !json.tx.trim()) {
    //             await bot.sendMessage(chatId, 'Invalid /gen payload. Expected: /gen {"id":123,"tx":"transaction hash"}');
    //             return;
    //         }

    //         // Save User transaction
    //         try {
    //             await genKey(json.id, json.tx, async (err, res) => {
    //                 if (!err) {
    //                     //console.log("r")
    //                     const outputFormat = JSON.stringify({ "id": json.id, "tx": json.tx, "key": res.key })
    //                     const outputFormat2 = JSON.stringify({ "id": json.id, "tx": json.tx, "key": "Invalid Transaction Hash Submitted!" })
    //                     //console.log(res)
    //                     bot.sendMessage(process.env.ADMIN_CHAT_ID, "/send " + outputFormat);
    //                     bot.sendMessage(process.env.ADMIN_CHAT_ID, "/send " + outputFormat2);
    //                 } else {
    //                     //console.log("e")
    //                     //console.log(err)
    //                     bot.sendMessage(process.env.ADMIN_CHAT_ID, err);
    //                 }
    //             })
    //         } catch (e) {
    //             console.log(e)
    //             console.log(e.message)
    //         }
    //         //Save user end!

    //     }
    // }
    else if (sendCommand == "/send") {
        if (chatId != process.env.ADMIN_CHAT_ID) {
            bot.sendMessage(chatId, "Admin Only Command!");
        }
        else {
            json = messageText.replace("/send ", "")
            //console.log(json)
            json = JSON.parse(json)
            const trans = await Trans.findOne({ "txHashSubmitted": json.tx })
            if (!trans.keySent) {
                trans.keySent = true
                await trans.save()
                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Activation Key Sent Successfully!\n" + "user id : " + json.id)
            } else {

                await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Key already sent to this user, for this txs.\n" + "user id : " + json.id)
            }

            await bot.sendMessage(json.id, "Your Activation Key : " + '"' + json.key + '"')

            const outputmsg = JSON.stringify({ "chatId": json.id, "trans": json.tx, "key": json.key, "wallet": trans.wallet })
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "/process " + outputmsg);

            const outputmsg2 = JSON.stringify({ "chatId": json.id, "msg": "-" })
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "/custom " + outputmsg2);
        }
    }
    else if (subs2 == "/" && subs != "/tx " && !sendCommand) {
        await bot.sendMessage(chatId, '❗ Invalid input ❗\n ⌨️Type /info to learn about this bot');
    }
    else if (processtxn == "/process") {
        if (chatId != process.env.ADMIN_CHAT_ID) {
            bot.sendMessage(chatId, "Admin Only Command!");
        }
        json = messageText.replace("/process ", "")
        //console.log(json)
        json = JSON.parse(json)
        const trans = await Trans.findOne({ "txHashSubmitted": json.trans })
        if (trans.txProcessed) {
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "This Transaction is already processed!")
        } else {
            trans.txProcessed = true
            await trans.save()
            await bot.sendMessage(process.env.ADMIN_CHAT_ID, "Transaction processed!")
        }
    }
    else if (/^\/reply(?:@\w+)?(?:\s|$)/.test(messageText)) {
        if (!isAdminChat || !isAdminUser) {
            await bot.sendMessage(chatId, 'Admin Only Command!');
            return;
        }

        const replyPayload = messageText.replace(/^\/reply(?:@\w+)?\s*/, '');
        const match = replyPayload.match(/^([1-9]\d{0,19})\s+([\s\S]+)$/);
        if (!match) {
            await bot.sendMessage(chatId, 'Usage: /reply <sender_chat_id> <message>');
            return;
        }

        const recipientChatId = match[1];
        const replyText = match[2].trim();
        if (!replyText || replyText.length > 4096) {
            await bot.sendMessage(chatId, 'Message must be 1-4096 characters.');
            return;
        }
        if (recipientChatId === String(chatId) || recipientChatId === String(adminTelegramUserId)) {
            await bot.sendMessage(chatId, 'Cannot send a reply to the admin chat or admin account.');
            return;
        }

        try {
            await bot.sendMessage(recipientChatId, replyText);
            await bot.sendMessage(chatId, `Message sent to sender ${recipientChatId}.`);
        } catch (error) {
            console.error(`Failed to send admin message to sender ${recipientChatId}:`, error.message);
            await bot.sendMessage(chatId, `Could not deliver the message to sender ${recipientChatId}.`);
        }
    }
    else if (custom == "/custom") {
        if (!isAdminChat) {
            await bot.sendMessage(chatId, 'Admin Only Command!');
            return;
        }

        let payload;
        try {
            payload = JSON.parse(messageText.replace(/^\/custom(?:@\w+)?\s*/, ''));
        } catch (error) {
            await bot.sendMessage(chatId, 'Invalid /custom payload. Expected: /custom {"chatId":123,"msg":"your message"}');
            return;
        }

        if (!payload || typeof payload !== 'object' || Array.isArray(payload)
            || typeof payload.msg !== 'string' || !payload.msg.trim()) {
            await bot.sendMessage(chatId, 'Invalid /custom payload. Expected: /custom {"chatId":123,"msg":"your message"}');
            return;
        }

        const recipientChatId = String(payload.chatId ?? '');
        if (!/^[1-9]\d{0,19}$/.test(recipientChatId)) {
            await bot.sendMessage(chatId, 'Invalid /custom chat ID.');
            return;
        }
        if (recipientChatId === String(chatId) || recipientChatId === adminTelegramUserId) {
            await bot.sendMessage(chatId, 'Cannot send a custom message to the admin chat or admin account.');
            return;
        }

        try {
            await bot.sendMessage(recipientChatId, payload.msg);
            await bot.sendMessage(chatId, `Custom message delivered to ${recipientChatId}.`);
        } catch (error) {
            console.error(`Failed to deliver /custom message to ${recipientChatId}:`, error.message);
            await bot.sendMessage(chatId, `Could not deliver the custom message to ${recipientChatId}.`);
        }
    }
    else {
        await bot.sendMessage(
            chatId,
            isAdminUser
                ? 'This is the admin account, so your message was not forwarded to support. Test sender messages from another Telegram account.'
                : supportNotificationSent
                    ? 'The support team will contact you within 24-48 hours. For live support, you must be subscribed to one of our plans.'
                    : 'We could not deliver your message to support. Please try again later.'
        );
        //bot.sendMessage(chatId, 'Welcome to the Flash USDT Activation Key Bot!');
        //bot.sendMessage(chatId, 'Type ' + '/start' + ' to get Started!');
    }
});

bot.on('callback_query', async (query) => {
    const replyMatch = query.data?.match(/^support_reply:(-?[1-9]\d{0,19})$/);
    if (!replyMatch) {
        return;
    }

    const chatId = query.message?.chat?.id;
    const senderChatId = replyMatch[1];
    if (!adminChatId || String(chatId) !== adminChatId
        || !adminTelegramUserId || String(query.from?.id) !== adminTelegramUserId) {
        try {
            await bot.answerCallbackQuery(query.id, {
                text: 'Only the configured admin can reply to sender notifications.',
                show_alert: true
            });
        } catch (error) {
            console.error('Failed to reject an unauthorized sender-reply button:', error.message);
        }
        return;
    }

    if (senderChatId === String(adminChatId) || senderChatId === String(adminTelegramUserId)) {
        try {
            await bot.answerCallbackQuery(query.id, {
                text: 'Cannot reply to the admin chat.',
                show_alert: true
            });
        } catch (error) {
            console.error('Failed to reject an admin-targeted sender-reply button:', error.message);
        }
        return;
    }

    try {
        await bot.answerCallbackQuery(query.id);
    } catch (error) {
        console.error('Failed to acknowledge the sender-reply button:', error.message);
        return;
    }

    try {
        await bot.sendMessage(
            chatId,
            `Reply to sender ${senderChatId}:\nEnter your message.`,
            {
                reply_markup: {
                    force_reply: true,
                    input_field_placeholder: 'Message to sender'
                }
            }
        );
    } catch (error) {
        console.error(`Failed to prompt for a reply to sender ${senderChatId}:`, error.message);
        await bot.sendMessage(chatId, 'Could not open the reply field. Please reply directly to the sender notification.');
    }
});

// const Bot = async () => {
//     return bot
// }

module.exports = bot
