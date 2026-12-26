(() => {
    const telegram = window.Telegram?.WebApp;
    const status = document.getElementById('status');
    const inbox = document.getElementById('inbox');
    const conversationList = document.getElementById('conversation-list');
    const chat = document.getElementById('chat');
    const messages = document.getElementById('messages');
    const messageForm = document.getElementById('message-form');
    const messageInput = document.getElementById('message-input');
    const sendButton = document.getElementById('send-button');
    const refreshButton = document.getElementById('refresh-conversations');

    let session;
    let selectedUserId;
    let latestMessageTime;
    let messageRequest = 0;
    let isLoadingMessages = false;
    const seenMessageIds = new Set();

    const setStatus = (text) => {
        status.textContent = text;
    };

    const api = async (path, options = {}) => {
        const headers = {
            'X-Telegram-Init-Data': telegram.initData,
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers
        };
        const response = await fetch(path, { ...options, headers });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.error || `Request failed (${response.status}).`);
        }
        return result;
    };

    const appendMessage = (message) => {
        if (seenMessageIds.has(message.id)) {
            return;
        }
        seenMessageIds.add(message.id);

        const article = document.createElement('article');
        article.className = `message${message.senderId === session.user.id ? ' mine' : ''}`;

        const text = document.createElement('div');
        text.className = 'message-text';
        text.textContent = message.text;

        const time = document.createElement('time');
        time.className = 'message-time';
        const date = new Date(message.createdAt);
        time.dateTime = date.toISOString();
        time.textContent = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

        article.append(text, time);
        messages.append(article);
        messages.scrollTop = messages.scrollHeight;

        if (!latestMessageTime || message.createdAt > latestMessageTime) {
            latestMessageTime = message.createdAt;
        }
    };

    const loadMessages = async (initial = false) => {
        if (!selectedUserId || isLoadingMessages) {
            return;
        }

        isLoadingMessages = true;
        const requestId = messageRequest;
        const query = new URLSearchParams();
        if (session.isAdmin) {
            query.set('userId', selectedUserId);
        }
        if (!initial && latestMessageTime) {
            query.set('after', latestMessageTime);
        }

        try {
            const result = await api(`/api/miniapp/messages?${query}`);
            if (requestId !== messageRequest) {
                return;
            }
            if (initial) {
                messages.replaceChildren();
                seenMessageIds.clear();
                latestMessageTime = undefined;
            }
            result.messages.forEach(appendMessage);
            if (initial && result.messages.length === 0) {
                setStatus('No messages yet. Send a message to start the conversation.');
            } else {
                setStatus('Connected');
            }
        } catch (error) {
            if (requestId === messageRequest) {
                setStatus(error.message);
            }
        } finally {
            if (requestId === messageRequest) {
                isLoadingMessages = false;
            }
        }
    };

    const selectConversation = (userId) => {
        selectedUserId = userId;
        latestMessageTime = undefined;
        messageRequest += 1;
        isLoadingMessages = false;
        seenMessageIds.clear();
        messages.replaceChildren();
        chat.hidden = false;

        for (const button of conversationList.querySelectorAll('.conversation')) {
            button.setAttribute('aria-current', String(button.dataset.userId === userId));
        }

        loadMessages(true);
    };

    const loadConversations = async () => {
        try {
            const result = await api('/api/miniapp/conversations');
            conversationList.replaceChildren();
            if (result.conversations.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'conversation-preview';
                empty.textContent = 'Sender conversations will appear here when they message support.';
                conversationList.append(empty);
                return;
            }

            for (const conversation of result.conversations) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'conversation';
                button.dataset.userId = conversation.userId;
                button.setAttribute('aria-current', String(conversation.userId === selectedUserId));
                button.addEventListener('click', () => selectConversation(conversation.userId));

                const title = document.createElement('span');
                title.className = 'conversation-title';
                title.textContent = conversation.username
                    ? `${conversation.name} (@${conversation.username})`
                    : conversation.name;

                const preview = document.createElement('span');
                preview.className = 'conversation-preview';
                preview.textContent = conversation.lastMessage;
                button.append(title, preview);
                conversationList.append(button);
            }
        } catch (error) {
            setStatus(error.message);
        }
    };

    const sendMessage = async (event) => {
        event.preventDefault();
        const text = messageInput.value.trim();
        if (!text || !selectedUserId) {
            return;
        }

        sendButton.disabled = true;
        try {
            const body = { text };
            if (session.isAdmin) {
                body.userId = selectedUserId;
            }
            const result = await api('/api/miniapp/messages', {
                method: 'POST',
                body: JSON.stringify(body)
            });
            messageInput.value = '';
            appendMessage(result.message);
            setStatus('Connected');
            if (session.isAdmin) {
                loadConversations();
            }
        } catch (error) {
            setStatus(error.message);
        } finally {
            sendButton.disabled = false;
            messageInput.focus();
        }
    };

    const start = async () => {
        if (!telegram || !telegram.initData) {
            setStatus('Open this page from the Telegram bot menu to use support chat.');
            return;
        }

        telegram.ready();
        telegram.expand();
        messageForm.addEventListener('submit', sendMessage);

        try {
            session = await api('/api/miniapp/session');
            if (session.isAdmin) {
                inbox.hidden = false;
                refreshButton.hidden = false;
                refreshButton.addEventListener('click', loadConversations);
                await loadConversations();
            } else {
                selectedUserId = session.user.id;
                chat.hidden = false;
                loadMessages(true);
            }
        } catch (error) {
            setStatus(error.message);
            return;
        }

        window.setInterval(() => {
            if (selectedUserId) {
                loadMessages();
            }
            if (session.isAdmin) {
                loadConversations();
            }
        }, 4000);
    };

    start();
})();
