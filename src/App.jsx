import { useState, useCallback, useEffect } from 'react';
import VideoPlayer from './components/VideoPlayer';
import LyricsVisualizer from './components/LyricsVisualizer';
import './index.css';

function App() {
  const [currentTime, setCurrentTime] = useState(0);
  const [urlInput, setUrlInput] = useState("https://www.youtube.com/watch?v=4mVo93E9wpU");
  const [videoId, setVideoId] = useState("4mVo93E9wpU");
  const [lyricsData, setLyricsData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleProgress = useCallback((state) => {
    setCurrentTime(state.playedSeconds);
  }, []);

  const handleLoadVideo = async () => {
    const match = urlInput.match(/(?:v=|youtu\.be\/|embed\/)([^&?]+)/);
    if (!match) {
        setErrorMsg("Invalid YouTube URL");
        return;
    }
    const id = match[1];
    setVideoId(id);
    setLoading(true);
    setErrorMsg("");
    setCurrentTime(0);

    try {
        const res = await fetch(`http://localhost:3001/api/lyrics?url=${encodeURIComponent(urlInput)}`);
        const data = await res.json();
        
        if (!res.ok) {
            setErrorMsg(data.error || "Failed to load lyrics.");
            setLyricsData([]);
        } else {
            setLyricsData(data);
        }
    } catch (err) {
        setErrorMsg("Failed to connect to the backend server. Make sure node server.js is running.");
        setLyricsData([]);
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    handleLoadVideo();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="layout-container">
      <div className="video-section">
        <div className="glass-panel" style={{ width: '100%', padding: '2rem', textAlign: 'center' }}>
          <h1 style={{ margin: 0, paddingBottom: '0.5rem' }}>Sonic<span style={{color: 'var(--text-primary)'}}>Sync</span></h1>
          <p style={{color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: '1.5rem'}}>
            Synchronized Bilingual Lyrics Visualizer
          </p>
          
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <input 
              type="text" 
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste YouTube Video URL here..."
              style={{
                flex: 1,
                padding: '0.8rem 1.2rem',
                borderRadius: '8px',
                border: '1px solid var(--panel-border)',
                background: 'rgba(0,0,0,0.2)',
                color: 'white',
                fontSize: '1rem',
                outline: 'none'
              }}
            />
            <button 
              onClick={handleLoadVideo}
              disabled={loading}
              style={{
                padding: '0.8rem 1.5rem',
                borderRadius: '8px',
                border: 'none',
                background: loading ? '#334155' : 'var(--accent-color)',
                color: loading ? '#94a3b8' : '#0f0c29',
                fontWeight: 'bold',
                fontSize: '1rem',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s'
              }}
            >
              {loading ? 'Loading...' : 'Load Song'}
            </button>
          </div>
          {errorMsg && <p style={{color: '#ef4444', marginTop: '1rem', fontSize: '0.9rem'}}>{errorMsg}</p>}
        </div>
        <div className="glass-panel video-wrapper">
          <VideoPlayer videoId={videoId} onProgress={handleProgress} />
        </div>
      </div>
      
      <div className="lyrics-section glass-panel">
        <LyricsVisualizer lyrics={lyricsData} currentTime={currentTime} />
      </div>
    </div>
  );
}

export default App;
