import express from 'express';
import cors from 'cors';
import { translate } from '@vitalets/google-translate-api';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const app = express();
app.use(cors());
app.use(express.json());

// LRC parser
function parseLRC(lrcString) {
  const lines = lrcString.split('\n');
  const lyrics = [];
  const timeRegex = /\[(\d{2}):(\d{2}\.\d{2,3})\]/;
  
  for (const line of lines) {
    const match = timeRegex.exec(line);
    if (!match) continue;
    
    const minutes = parseInt(match[1]);
    const seconds = parseFloat(match[2]);
    const text = line.replace(timeRegex, '').trim();
    
    // Ignore empty lines
    if (!text) continue;
    
    lyrics.push({
      time: (minutes * 60) + seconds,
      text: text
    });
  }
  return lyrics;
}

// Helper: extract video ID from URL
function extractVideoId(url) {
  const match = url.match(/(?:v=|youtu\.be\/|embed\/)([^&?]+)/);
  return match ? match[1] : null;
}

// Helper: normalize YouTube Music URLs to standard YouTube
function normalizeYouTubeUrl(url) {
  return url.replace('music.youtube.com', 'www.youtube.com');
}

// Helper: find saved lyrics for a given videoId
function findSavedLyrics(videoId) {
  try {
    const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
    for (const file of files) {
      const filePath = path.join(DATA_DIR, file);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (data.videoId === videoId) {
        console.log(`Found saved lyrics for ${videoId} → ${file}`);
        return data;
      }
    }
  } catch (err) {
    console.error('Error scanning saved lyrics:', err);
  }
  return null;
}

// Helper: sanitize a string for safe use as a filename
function sanitizeFilename(name) {
  return name
    .replace(/[<>:"\/\\|?*]/g, '')  // remove illegal chars
    .replace(/\s+/g, '_')            // spaces → underscores
    .substring(0, 100)               // limit length
    .trim() || 'untitled';
}

// GET /api/lyrics/saved/:videoId — Scan data dir for a saved file matching this videoId
app.get('/api/lyrics/saved/:videoId', (req, res) => {
  const { videoId } = req.params;
  const saved = findSavedLyrics(videoId);
  if (saved) return res.json(saved);
  return res.status(404).json({ error: 'No saved lyrics found.' });
});

// POST /api/lyrics/save — Save lyrics (with timestamps) to disk, named by song title
app.post('/api/lyrics/save', (req, res) => {
  const { videoId, title, lyrics } = req.body;

  if (!videoId || !title || !Array.isArray(lyrics)) {
    return res.status(400).json({ error: 'Missing videoId, title, or lyrics array.' });
  }

  const safeName = sanitizeFilename(title);
  const filePath = path.join(DATA_DIR, `${safeName}.json`);
  const payload = { videoId, title, lyrics };

  try {
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
    console.log(`Saved lyrics "${title}" → ${filePath}`);
    res.json({ success: true, filename: `${safeName}.json` });
  } catch (err) {
    console.error('Error saving lyrics:', err);
    res.status(500).json({ error: 'Failed to save lyrics.' });
  }
});

app.get('/api/lyrics', async (req, res) => {
  const rawUrl = req.query.url;
  const skipTranslation = req.query.translate === 'false';

  if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });

  // Normalize YouTube Music URLs to standard YouTube URLs
  const videoUrl = normalizeYouTubeUrl(rawUrl);
  const videoId = extractVideoId(videoUrl);

  try {
    // 0. Check for saved lyrics first — always prefer local data
    if (videoId) {
      const saved = findSavedLyrics(videoId);
      if (saved) {
        console.log(`Returning saved lyrics for ${videoId} (skipping LRCLIB)`);
        return res.json(saved);
      }
    }

    // 1. Get Title and Artist from YouTube oEmbed
    const oembedRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`);
    if (!oembedRes.ok) return res.status(404).json({ error: 'Invalid YouTube URL or video not found' });
    const videoInfo = await oembedRes.json();
    const fullTitle = videoInfo.title;

    // A very basic extraction (assuming "Artist - Title" format, fallback to full title)
    let trackName = fullTitle;
    let artistName = "";
    if (fullTitle.includes("-")) {
      const parts = fullTitle.split("-");
      artistName = parts[0].trim();
      trackName = parts[1].trim();
    }
    
    // Clean up generic music video tags like (Official Video)
    trackName = trackName.replace(/\(.*?\)/gi, '').replace(/\[.*?\]/g, '').trim();

    console.log(`Searching LRCLIB for: Artist="${artistName}", Track="${trackName}"`);

    // 2. Fetch LRC from LRCLIB — try multiple search strategies
    let syncedLyricsFound = null;
    const allLrclibResults = [];

    // Strategy 1: artist + track
    const lrclibUrl = `https://lrclib.net/api/search?track_name=${encodeURIComponent(trackName)}${artistName ? `&artist_name=${encodeURIComponent(artistName)}` : ''}`;
    const lrcRes = await fetch(lrclibUrl);
    const lrcData = await lrcRes.json();
    if (Array.isArray(lrcData)) allLrclibResults.push(...lrcData);
    if (lrcData?.length > 0 && lrcData[0].syncedLyrics) {
      syncedLyricsFound = lrcData[0].syncedLyrics;
    }

    // Strategy 2: generic q= search with cleaned title
    if (!syncedLyricsFound) {
      const fallbackQuery = fullTitle.replace(/\(.*?\)/gi, '').replace(/\[.*?\]/gi, '').trim();
      console.log(`LRCLIB fallback q="${fallbackQuery}"`);
      const fb1 = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(fallbackQuery)}`);
      const fb1Data = await fb1.json();
      if (Array.isArray(fb1Data)) allLrclibResults.push(...fb1Data);
      if (fb1Data?.length > 0 && fb1Data[0].syncedLyrics) {
        syncedLyricsFound = fb1Data[0].syncedLyrics;
      }
    }

    // Strategy 3: q= with just trackName
    if (!syncedLyricsFound && trackName !== fullTitle) {
      console.log(`LRCLIB fallback q="${trackName}"`);
      const fb2 = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(trackName)}`);
      const fb2Data = await fb2.json();
      if (Array.isArray(fb2Data)) allLrclibResults.push(...fb2Data);
      if (fb2Data?.length > 0 && fb2Data[0].syncedLyrics) {
        syncedLyricsFound = fb2Data[0].syncedLyrics;
      }
    }

    // 3. If LRCLIB has no synced lyrics, check for plain (unsynced) lyrics
    if (!syncedLyricsFound) {
      let plainLyricsText = null;
      const withPlain = allLrclibResults.find(r => r.plainLyrics);
      if (withPlain) {
        plainLyricsText = withPlain.plainLyrics;
        console.log(`Found LRCLIB plain (unsynced) lyrics.`);
      }

      if (plainLyricsText) {
        const plainLines = plainLyricsText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        console.log(`Returning ${plainLines.length} lines of unsynced lyrics.`);
        const bilingualLyrics = plainLines.map((line) => ({
          time: 0,
          en: line,
          es: ""
        }));
        return res.json({ title: fullTitle, videoId, lyrics: bilingualLyrics, synced: false });
      }

      // No lyrics found anywhere
      return res.status(404).json({
        error: `Lyrics not found for "${fullTitle}". You can manually create a JSON file in the data/ folder.`
      });
    }

    const syncedLyricsText = syncedLyricsFound;
    const parsedLyrics = parseLRC(syncedLyricsText);
    
    if (parsedLyrics.length === 0) {
        return res.status(404).json({ error: 'Found lyrics but they are not synchronized (no timestamps).' });
    }

    console.log(`Found ${parsedLyrics.length} lines of synced lyrics.`);

    // 3. Translate lyrics to Spanish (unless skipped)
    if (skipTranslation) {
      console.log('Translation skipped by user request.');
      const bilingualLyrics = parsedLyrics.map((lyric) => ({
        time: lyric.time,
        en: lyric.text,
        es: ""
      }));
      return res.json({ title: fullTitle, videoId, lyrics: bilingualLyrics });
    }

    console.log('Translating...');
    // Translate in batches to prevent API errors. We'll join sentences with " /// " as a strong delimiter
    const fullEnglishText = parsedLyrics.map(l => l.text).join(' /// ');
    
    let translatedText = "";
    try {
        const result = await translate(fullEnglishText, { to: 'es' });
        translatedText = result.text;
    } catch(err) {
        console.error("Translation error", err);
        return res.status(500).json({ error: 'Translation failed. Rate limited by API.' });
    }

    // Google translate often adds spaces around punctuation, so handle both "///" and " / / / "
    const translatedLines = translatedText.split(/\s*\/\/\/\s*/);
    
    // Assemble final JSON
    const bilingualLyrics = parsedLyrics.map((lyric, idx) => ({
      time: lyric.time,
      en: lyric.text,
      // If mismatches occur, fallback safely to english text
      es: translatedLines[idx] ? translatedLines[idx].trim() : lyric.text
    }));

    res.json({ title: fullTitle, videoId, lyrics: bilingualLyrics });

  } catch (error) {
    console.error("API Error: ", error);
    res.status(500).json({ error: 'Internal server error while processing lyrics.' });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Lyrics proxy server running on http://localhost:${PORT}`);
});
