async function test() {
  try {
    const res = await fetch('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=4mVo93E9wpU&format=json');
    const data = await res.json();
    console.log("Found Title:", data.title);
  } catch(e) { console.error("Error:", e.message) }
}
test();
