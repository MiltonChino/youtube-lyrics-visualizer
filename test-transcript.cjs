const { YoutubeTranscript } = require('youtube-transcript');

async function test() {
  try {
    const transcript = await YoutubeTranscript.fetchTranscript('4mVo93E9wpU');
    console.log("English:", transcript.slice(0, 5));
    // Let's see if we can get auto-translated spanish
    try {
        const transcriptEs = await YoutubeTranscript.fetchTranscript('4mVo93E9wpU', { lang: 'es' });
        console.log("Spanish:", transcriptEs.slice(0, 5));
    } catch (esError) {
        console.log("No es transcript natively. We will need translate API.");
    }
  } catch (e) {
    console.error("Error fetching transcript: ", e);
  }
}

test();
