# Telegram Flash Bot

Telegram bot and static website served by an Express application.

## Requirements

- Node.js 18 or later
- npm
- A Telegram bot token from BotFather

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `BOTTOKEN`, `ADMIN_CHAT_ID`, and `MONGODB_URI` in `.env`. Set `ADMIN_TELEGRAM_USER_ID` to the admin's personal Telegram user ID if `ADMIN_CHAT_ID` is a group chat ID.
4. Start the application with `npm start`, or use `npm run dev` during development.

`ADMIN_CHAT_ID` is the Telegram chat ID that receives owner notifications. Keep `.env` private and do not commit real credentials.

Send `/users` to the bot from the configured admin chat to receive the saved users' chat IDs and usernames.

Send `/broadcast your message` from the configured admin chat to deliver a plain-text message to all saved users. The bot reports the number of successful and failed deliveries.

The bot menu opens a chat-only Telegram Mini App at `https://blockchainsmiths.com/mini-app.html` (override with `MINI_APP_URL`). Register `blockchainsmiths.com` as the bot's Mini App domain in BotFather. Senders can message support in the app; the admin sees sender conversations and can reply from the same app. In regular bot chat, the admin can use Telegram's **Reply** action on a forwarded sender notification; plain-text replies and `/custom` replies are sent to that sender. `/custom` sent to the admin chat itself is rejected. Messages are stored in MongoDB in `miniAppMessages` and update while the Mini App is open.

Use `https://blockchainsmiths.com/ping` as a GET URL in your cron job to wake the app; it responds with only `ok`. The app's internal self-ping is disabled. The Express server serves the website files from `public/`, with `public/index.html` at `/`.

Render Free web services can spin down after 15 minutes without inbound traffic. A scheduled request to `/ping` may wake the service, but is not guaranteed to prevent sleep; use a paid always-on web service if the bot must remain continuously available. At startup, the bot registers its command list and enables the Mini App menu button. If the menu button does not appear, verify the bot is in a private chat, send `/start`, and check the Render logs for Telegram setup errors.

## Project structure

```text
src/
  app.js              Express middleware, routes, and static files
  server.js           Application startup
  bot/                Telegram bot and its image assets
  models/             User, transaction, and blocklist models
  routes/             HTTP and Mini App API routes
  services/           Bot data, activation-key, and Mini App auth services
  storage/            MongoDB persistence
public/               Static website and browser assets
  mini-app.html       Telegram support chat Mini App
index.js              Root startup entry point
```

User profiles, submitted transactions, blocklist records, and Mini App chat messages are stored in MongoDB in the `users`, `transactions`, `blocklist`, and `miniAppMessages` collections. User chat IDs are stored as strings with a unique index, so each chat has one user profile that is updated whenever they contact the bot.

### Configure MongoDB on Render

1. In MongoDB Atlas, create a database user and allow network access from your Render service. Use a strong password.
2. In Render's service **Environment** settings, add `MONGODB_URI` with the Atlas connection string. Add `MONGODB_DATABASE` with the database name `telegram_flash_bot` (or choose another name).
3. Save and deploy. The service connects to MongoDB before starting the bot or accepting web requests.

Keep the connection string in Render's environment settings; never put database credentials in source code or commit them.

### Importing an existing JSON database

If you still have a `data/database.json` file you want to preserve, copy it to a secure location available to the service and set `LEGACY_DATA_FILE` to its absolute path for the initial import. The import only runs if all three MongoDB collections are empty; it stops rather than overwriting a non-empty database. After a successful import, remove `LEGACY_DATA_FILE` from Render and redeploy. If the old JSON file has already been lost and there is no backup, it cannot be recovered.
