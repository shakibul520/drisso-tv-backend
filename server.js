const express = require('express');
const axios = require('axios');
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/api/stream', async (req, res) => {
    const { id, type, s, e } = req.query;
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!id || !type) {
        return res.status(400).json({ error: "Missing id or type" });
    }

    try {
        let targetUrl = type === 'movie' 
            ? `https://vidsrc.pro/embed/movie/${id}`
            : `https://vidsrc.pro/embed/tv/${id}/${s || 1}/${e || 1}`;

        const response = await axios.get(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
        });

        const match = response.data.match(/(https:\/\/.*?\.m3u8.*?)"/);
        
        if (match && match[1]) {
            res.json({ source: match[1] });
        } else {
            res.json({ source: targetUrl, isEmbed: true });
        }
    } catch (error) {
        res.status(500).json({ error: "Streaming link could not be fetched" });
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
