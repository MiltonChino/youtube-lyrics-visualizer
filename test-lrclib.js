async function test() {
  try {
    const res = await fetch('https://lrclib.net/api/search?track_name=Diamonds&artist_name=Rihanna');
    const data = await res.json();
    if (data.length > 0 && data[0].syncedLyrics) {
        console.log("Success! LRC found:");
        console.log(data[0].syncedLyrics.slice(0, 150));
    } else {
        console.log("No synced lyrics found.");
    }
  } catch(e) { console.error("Error:", e.message) }
}
test();
