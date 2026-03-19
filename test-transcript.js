async function test() {
  try {
    const pkg = await import('youtube-transcript');
    console.log("Exports available: ", Object.keys(pkg));
    const YoutubeTranscript = pkg.YoutubeTranscript || pkg.default?.YoutubeTranscript || pkg.default;
    
    if (!YoutubeTranscript) throw new Error("Could not find YoutubeTranscript export");
    
    const transcript = await YoutubeTranscript.fetchTranscript('4mVo93E9wpU');
    console.log("English:", transcript.slice(0, 2));
    
    try {
        const transcriptEs = await YoutubeTranscript.fetchTranscript('4mVo93E9wpU', { lang: 'es' });
        console.log("Spanish:", transcriptEs.slice(0, 2));
    } catch (esError) {
        console.log("No es transcript natively. We will need translate API.");
    }
  } catch (e) {
    console.error("Error fetching transcript: ", e);
  }
}

test();
