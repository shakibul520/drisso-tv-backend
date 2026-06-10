const express = require('express');
const cors = require('cors');
const axios = require('axios');
const puppeteer = require('puppeteer');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const TMDB_API_KEY = '05902896074695709d7763505bb88b4d';

app.use(cors());
app.use(express.static(path.join(__dirname))); 

// ==========================================
// 1. TMDB API: Search & Trending
// ==========================================
app.get('/api/movies/search', async (req, res) => {
    const { query } = req.query;
    const url = query 
        ? `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`
        : `https://api.themoviedb.org/3/trending/all/day?api_key=${TMDB_API_KEY}`;

    try {
        const { data } = await axios.get(url);
        const results = data.results.filter(item => item.poster_path).map(item => ({
            id: item.id.toString(),
            title: item.title || item.name,
            type: item.media_type || (item.title ? 'movie' : 'tv'),
            rating: item.vote_average ? item.vote_average.toFixed(1) : '0.0',
            year: (item.release_date || item.first_air_date || 'N/A').split('-')[0],
            poster: `https://image.tmdb.org/t/p/w500${item.poster_path}`,
            backdrop: `https://image.tmdb.org/t/p/original${item.backdrop_path}`,
            desc: item.overview || 'No description available.'
        }));
        res.json({ success: true, results });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch TMDB data' });
    }
});

// ==========================================
// 2. TMDB API: Details & Metadata
// ==========================================
app.get('/api/movies/details', async (req, res) => {
    const { id, type } = req.query;
    try {
        const { data } = await axios.get(`https://api.themoviedb.org/3/${type}/${id}?api_key=${TMDB_API_KEY}&append_to_response=credits,similar`);
        
        let seasons = [];
        if (type === 'tv' && data.seasons) {
            seasons = data.seasons.filter(s => s.season_number > 0).map(s => ({
                season: s.season_number,
                episodes: s.episode_count
            }));
        }

        const detail = {
            id: data.id.toString(),
            title: data.title || data.name,
            type: type,
            rating: data.vote_average.toFixed(1),
            year: (data.release_date || data.first_air_date || '').split('-')[0],
            runtime: type === 'movie' ? `${data.runtime} min` : `${data.number_of_seasons} Seasons`,
            desc: data.overview,
            poster: `https://image.tmdb.org/t/p/w500${data.poster_path}`,
            backdrop: `https://image.tmdb.org/t/p/original${data.backdrop_path}`,
            genres: data.genres.map(g => g.name),
            seasons: seasons,
            cast: data.credits.cast.slice(0, 10).map(c => ({
                name: c.name,
                role: c.character,
                img: c.profile_path ? `https://image.tmdb.org/t/p/w200${c.profile_path}` : 'https://via.placeholder.com/150'
            })),
            related: data.similar.results.slice(0, 5).map(r => ({
                id: r.id.toString(),
                title: r.title || r.name,
                poster: `https://image.tmdb.org/t/p/w200${r.poster_path}`
            }))
        };
        res.json({ success: true, detail });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch details' });
    }
});

// ==========================================
// 3. PUPPETEER SCRAPER: Ad-Free Video Source
// ==========================================
app.get('/api/stream', async (req, res) => {
    const { tmdbId, type, s, e, server } = req.query;
    
    let targetUrl = `https://vidsrc.xyz/embed/movie/${tmdbId}`;
    if (type === 'tv') targetUrl = `https://vidsrc.xyz/embed/tv/${tmdbId}/${s}/${e}`;

    let browser;
    try {
        browser = await puppeteer.launch({
            headless: 'new',
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || null,
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox', 
                '--disable-dev-shm-usage', // Essential for Docker/Render
                '--disable-web-security'
            ]
        });
        
        const page = await browser.newPage();
        await page.setRequestInterception(true);
        
        let foundSource = null;

        page.on('request', (request) => {
            const url = request.url();
            const resourceType = request.resourceType();

            const blockedDomains = ['adsterra', 'popads', 'doubleclick', 'google-analytics'];
            if (blockedDomains.some(domain => url.includes(domain)) || ['image', 'stylesheet', 'font'].includes(resourceType)) {
                request.abort();
            } else {
                request.continue();
            }
        });

        page.on('response', async (response) => {
            const url = response.url();
            if (url.includes('.m3u8') || url.includes('.mp4')) {
                if (!url.includes('chunk') && !foundSource) {
                    foundSource = url;
                }
            }
        });

        await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 15000 });
        await new Promise(resolve => setTimeout(resolve, 3000));

        await browser.close();

        if (foundSource) {
            res.json({ success: true, source: foundSource, isDemo: false });
        } else {
            res.json({ success: true, source: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', isDemo: true });
        }
    } catch (error) {
        if (browser) await browser.close();
        res.json({ success: true, source: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', isDemo: true });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Drisso TV Backend running on port ${PORT}`);
});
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
