const express = require('express');
const axios = require('axios');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

app.get('/api/stream', async (req, res) => {
    const { id, type, s, e, server } = req.query;

    if (!id || !type) {
        return res.status(400).json({ error: "Missing id or type" });
    }

    // মাল্টিপল সার্ভার হ্যান্ডেল করার জন্য ডাইনামিক ইউআরএল ম্যাপিং
    let targetUrl = '';
    if (server === '1') {
        targetUrl = type === 'movie' ? `https://vidsrc.xyz/embed/movie/${id}` : `https://vidsrc.xyz/embed/tv/${id}/${s || 1}/${e || 1}`;
    } else if (server === '2') {
        targetUrl = type === 'movie' ? `https://www.2embed.cc/embed/${id}` : `https://www.2embed.cc/embedtv/${id}&s=${s || 1}&e=${e || 1}`;
    } else {
        targetUrl = type === 'movie' ? `https://vidapi.xyz/embed/movie/${id}` : `https://vidapi.xyz/embed/tv/${id}&s=${s || 1}&e=${e || 1}`;
    }

    try {
        // রিকোয়েস্ট টাইমআউট লজিক সেট করা হলো (৫ সেকেন্ড)
        const response = await axios.get(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
            timeout: 5000 
        });

        const match = response.data.match(/(https:\/\/.*?\.m3u8.*?)"/);
        
        if (match && match[1]) {
            res.json({ source: match[1], isEmbed: false });
        } else {
            // যদি স্ক্র্যাপ করতে না পারে, তবে সরাসরি মূল এম্বেড লিংক পাঠাবে
            res.json({ source: targetUrl, isEmbed: true });
        }
    } catch (error) {
        // সার্ভার ডাউন বা ব্লক থাকলেও সাইট ভাঙবে না, সরাসরি এম্বেড লিংক ব্যাকআপে যাবে
        res.json({ source: targetUrl, isEmbed: true });
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
