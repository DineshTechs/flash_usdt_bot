# Telegram Flash Bot

Telegram bot and static website served by an Express application.

## Requirements

- Node.js 18 or later
- npm
- A Telegram bot token from BotFather

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `BOTTOKEN` and `ADMIN_CHAT_ID` in `.env`.
4. Start the application with `npm start`, or use `npm run dev` during development.

`ADMIN_CHAT_ID` is the Telegram chat ID that receives owner notifications. Keep `.env` private and do not commit real credentials.

Send `/users` to the bot from the configured admin chat to receive the saved users' chat IDs and usernames.

The server pings `SELF_PING_URL` every five minutes (defaults to the configured Render app URL). Set `SELF_PING_URL` to your deployed app URL if it differs. A self-ping may not prevent sleep when the hosting provider enforces spin-down policies.

## Project structure

```text
src/
  app.js              Express middleware, routes, and static files
  server.js           Application startup
  bot/                Telegram bot and its image assets
  models/             User, transaction, and blocklist models
  routes/             HTTP routes
  services/           Bot data and activation-key services
  storage/            JSON file persistence
public/               Static website and browser assets
index.js              Root startup entry point
```

User profiles, submitted transactions, and blocklist records are persisted in `data/database.json`. Telegram user profiles include the chat/user IDs, username, name, language, premium/bot flags, and creation/update/last-seen timestamps. Transaction records include the transaction hash, owner, wallet, activation key, and processing status. The `data/` directory is excluded from version control; back it up securely. Set `DATA_FILE` to use a different database file path.
