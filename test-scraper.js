import { getSubtitles } from 'youtube-captions-scraper';

async function test() {
  try {
    const subtitles = await getSubtitles({
      videoID: '4mVo93E9wpU' 
    });
    console.log("Subtitles:", subtitles.slice(0, 3));
  } catch(e) { console.error("Error:", e.message) }
}
test();
