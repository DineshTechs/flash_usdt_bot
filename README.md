# Telegram Flash Bot

Telegram bot and static website served by an Express application.

## Requirements

- Node.js 18 or later
- npm
- A Telegram bot token from BotFather

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `BOTTOKEN`, `ADMIN_CHAT_ID`, and `MONGODB_URI` in `.env`.
4. Start the application with `npm start`, or use `npm run dev` during development.

`ADMIN_CHAT_ID` is the Telegram chat ID that receives owner notifications. Keep `.env` private and do not commit real credentials.

Send `/users` to the bot from the configured admin chat to receive the saved users' chat IDs and usernames.

Send `/broadcast your message` from the configured admin chat to deliver a plain-text message to all saved users. The bot reports the number of successful and failed deliveries.

The server pings `SELF_PING_URL` every five minutes. On Render, it defaults to the `RENDER_EXTERNAL_URL` environment variable; set `SELF_PING_URL` only if you need to use a different HTTPS URL. The Express server serves the website files from `public/`, with `public/index.html` at `/`.

Render Free web services can spin down after 15 minutes without inbound traffic. A self-ping can help keep an active instance receiving requests, but is not a guaranteed way to prevent sleep; use a paid always-on web service if the bot must remain continuously available. The bot registers its command list and enables the commands menu button at startup. If Telegram still shows no menu after deploying, verify the bot is in a private chat, send `/start`, and check the Render logs for command setup errors.

## Project structure

```text
src/
  app.js              Express middleware, routes, and static files
  server.js           Application startup
  bot/                Telegram bot and its image assets
  models/             User, transaction, and blocklist models
  routes/             HTTP routes
  services/           Bot data and activation-key services
  storage/            MongoDB persistence
public/               Static website and browser assets
index.js              Root startup entry point
```

User profiles, submitted transactions, and blocklist records are stored in MongoDB in the `users`, `transactions`, and `blocklist` collections. User chat IDs are stored as strings with a unique index, so each chat has one user profile that is updated whenever they contact the bot.

### Configure MongoDB on Render

1. In MongoDB Atlas, create a database user and allow network access from your Render service. Use a strong password.
2. In Render's service **Environment** settings, add `MONGODB_URI` with the Atlas connection string. Add `MONGODB_DATABASE` with the database name `telegram_flash_bot` (or choose another name).
3. Save and deploy. The service connects to MongoDB before starting the bot or accepting web requests.

Keep the connection string in Render's environment settings; never put database credentials in source code or commit them.

### Importing an existing JSON database

If you still have a `data/database.json` file you want to preserve, copy it to a secure location available to the service and set `LEGACY_DATA_FILE` to its absolute path for the initial import. The import only runs if all three MongoDB collections are empty; it stops rather than overwriting a non-empty database. After a successful import, remove `LEGACY_DATA_FILE` from Render and redeploy. If the old JSON file has already been lost and there is no backup, it cannot be recovered.
