(() => {
    const telegram = window.Telegram?.WebApp;
    const status = document.getElementById('status');
    const form = document.getElementById('send-form');
    const chatIdInput = document.getElementById('chat-id');
    const replyInput = document.getElementById('reply');
    const sendButton = document.getElementById('send-button');

    const send = async (path, body) => {
        const response = await fetch(path, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Telegram-Init-Data': telegram.initData
            },
            body: JSON.stringify(body)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.error || `Request failed (${response.status}).`);
        }
        return result;
    };

    const start = async () => {
        if (!telegram || !telegram.initData) {
            status.textContent = 'Open this page from the admin bot menu or send /app to the bot.';
            return;
        }

        telegram.ready();
        telegram.expand();

        try {
            const response = await fetch('/api/miniapp/session', {
                headers: { 'X-Telegram-Init-Data': telegram.initData }
            });
            const session = await response.json().catch(() => ({}));
            if (!response.ok || !session.isAdmin) {
                throw new Error(session.error || 'Admin access required.');
            }

            form.hidden = false;
            status.textContent = 'Enter a sender chat ID and your message.';
        } catch (error) {
            status.textContent = error.message;
            return;
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            sendButton.disabled = true;
            status.textContent = 'Sending through the bot…';

            try {
                await send('/api/miniapp/messages', {
                    chatId: chatIdInput.value.trim(),
                    text: replyInput.value.trim()
                });
                replyInput.value = '';
                status.textContent = 'Message delivered to sender.';
            } catch (error) {
                status.textContent = error.message;
            } finally {
                sendButton.disabled = false;
            }
        });
    };

    start();
})();
