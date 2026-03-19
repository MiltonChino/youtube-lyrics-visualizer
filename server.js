import express from 'express';
import cors from 'cors';
import { translate } from '@vitalets/google-translate-api';

const app = express();
app.use(cors());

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

app.get('/api/lyrics', async (req, res) => {
  const videoUrl = req.query.url;
  if (!videoUrl) return res.status(400).json({ error: 'Missing url parameter' });

  try {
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

    // 2. Fetch LRC from LRCLIB
    const lrclibUrl = `https://lrclib.net/api/search?track_name=${encodeURIComponent(trackName)}${artistName ? `&artist_name=${encodeURIComponent(artistName)}` : ''}`;
    const lrcRes = await fetch(lrclibUrl);
    const lrcData = await lrcRes.json();
    
    if (!lrcData || lrcData.length === 0 || !lrcData[0].syncedLyrics) {
        // Fallback search with fullTitle
        const fallbackQuery = fullTitle.replace(/\(.*?\)/gi, '').trim();
        console.log(`Fallback LRCLIB search for: "${fallbackQuery}"`);
        const fallbackRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(fallbackQuery)}`);
        const fallbackData = await fallbackRes.json();
        
        if (!fallbackData || fallbackData.length === 0 || !fallbackData[0].syncedLyrics) {
            return res.status(404).json({ error: 'Lyrics not found in LRCLIB for this track.' });
        }
        lrcData[0] = fallbackData[0];
    }

    const syncedLyricsText = lrcData[0].syncedLyrics;
    const parsedLyrics = parseLRC(syncedLyricsText);
    
    if (parsedLyrics.length === 0) {
        return res.status(404).json({ error: 'Found lyrics but they are not synchronized (no timestamps).' });
    }

    console.log(`Found ${parsedLyrics.length} lines of synced lyrics. Translating...`);

    // 3. Translate lyrics to Spanish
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

    res.json(bilingualLyrics);

  } catch (error) {
    console.error("API Error: ", error);
    res.status(500).json({ error: 'Internal server error while processing lyrics.' });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Lyrics proxy server running on http://localhost:${PORT}`);
});
