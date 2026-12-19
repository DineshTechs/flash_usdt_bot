const https = require('https');
const mongoStore = require('./storage/mongoStore');

const port = Number(process.env.PORT) || 3000;
const selfPingUrl = process.env.SELF_PING_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim();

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

    if (!selfPingUrl) {
        console.warn('Self-ping is disabled; set SELF_PING_URL or use a Render service with RENDER_EXTERNAL_URL.');
        return;
    }

    let selfPingTarget;
    try {
        selfPingTarget = new URL(selfPingUrl);
    } catch (error) {
        console.error('Self-ping is disabled because its URL is invalid:', error.message);
        return;
    }

    if (selfPingTarget.protocol !== 'https:') {
        console.error('Self-ping is disabled because its URL must use HTTPS.');
        return;
    }

    const pingServer = () => {
        const request = https.get(selfPingTarget, (response) => {
            response.resume();
            if (response.statusCode < 200 || response.statusCode >= 400) {
                console.error(`Self-ping returned HTTP ${response.statusCode}.`);
            }
        });

        request.setTimeout(10_000, () => {
            request.destroy(new Error('Self-ping request timed out.'));
        });

        request.on('error', (error) => {
            console.error('Self-ping failed:', error.message);
        });
    };

    pingServer();
    setInterval(pingServer, 5 * 60 * 1000);
};

startServer().catch((error) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    const errorMessage = error instanceof Error ? error.message : String(error);
    const safeMessage = errorMessage
        .replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb+srv://[redacted]@')
        .replace(/(MONGODB_URI\s*[:=]\s*)\S+/gi, '$1[redacted]');
    const errorCode = error && typeof error === 'object' && 'code' in error
        ? ` [code: ${String(error.code)}]`
        : '';

    console.error(`Failed to start server (${errorName})${errorCode}: ${safeMessage}`);
    console.error('Check that MONGODB_URI is set correctly, the Atlas database user credentials are valid, and Atlas network access permits this Render service.');
    process.exitCode = 1;
});
