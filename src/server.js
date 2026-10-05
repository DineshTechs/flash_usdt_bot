const https = require('https');
require('./bot');
const app = require('./app');

const port = Number(process.env.PORT) || 3000;
const selfPingUrl = process.env.SELF_PING_URL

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
