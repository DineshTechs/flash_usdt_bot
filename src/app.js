const path = require('path');
const cors = require('cors');
const express = require('express');
const siteRouter = require('./routes/site');

const app = express();

app.use(cors());
app.use(express.json());
app.get('/ping', (req, res) => {
    res.type('text/plain').send('ok');
});
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(siteRouter);

module.exports = app;
