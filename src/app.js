const path = require('path');
const cors = require('cors');
const express = require('express');
const siteRouter = require('./routes/site');

const app = express();

app.use(cors());
app.use(express.json());
app.use(siteRouter);
//app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/', (req, res) => {
    res.status(200).send('ok');
});

module.exports = app;
