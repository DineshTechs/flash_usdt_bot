const https = require('https');
const mongoStore = require('./storage/mongoStore');

const port = Number(process.env.PORT) || 3000;
const selfPingUrl = process.env.SELF_PING_URL;

const startServer = async () => {
    await mongoStore.connect();
    console.log(`Connected to MongoDB database: ${process.env.MONGODB_DATABASE?.trim() || 'telegram_flash_bot'}`);

    if (process.env.LEGACY_DATA_FILE) {
        const imported = await mongoStore.importLegacyJson(process.env.LEGACY_DATA_FILE);
        if (imported) {
            console.log('Imported legacy JSON data into MongoDB.');
        } else {
            console.warn('Skipped legacy JSON import because the MongoDB database already contains data.');
        }
    }

    require('./bot');
    const app = require('./app');
    app.listen(port, () => {
        console.log(`Server is listening on port ${port}`);
    });

    setInterval(() => {
        const request = https.get(selfPingUrl, (response) => {
            response.resume();
        });

        request.setTimeout(10_000, () => {
            request.destroy(new Error('Self-ping request timed out.'));
        });

        request.on('error', (error) => {
            console.error('Self-ping failed:', error.message);
        });
    }, 5 * 60 * 1000);
};

startServer().catch((error) => {
    console.error(
        `Failed to start server (${error.name}). Check MONGODB_URI, MongoDB credentials, and Atlas network access.`
    );
    process.exitCode = 1;
});
