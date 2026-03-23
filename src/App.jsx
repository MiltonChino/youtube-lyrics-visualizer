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
  const [skipTranslation, setSkipTranslation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [songTitle, setSongTitle] = useState("");

  const handleProgress = useCallback((state) => {
    setCurrentTime(state.playedSeconds);
  }, []);

  const extractId = (url) => {
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([^&?]+)/);
    return match ? match[1] : null;
  };

  const handleLoadVideo = async () => {
    const id = extractId(urlInput);
    if (!id) {
      setErrorMsg("Invalid YouTube URL");
      return;
    }
    setVideoId(id);
    setLoading(true);
    setErrorMsg("");
    setSaveMsg("");
    setCurrentTime(0);

    try {
      // 1. Check for saved lyrics first
      const savedRes = await fetch(`http://localhost:3001/api/lyrics/saved/${id}`);
      if (savedRes.ok) {
        const savedData = await savedRes.json();
        setLyricsData(savedData.lyrics || savedData);
        setSongTitle(savedData.title || "");
        setSaveMsg(`✓ Loaded saved lyrics for "${savedData.title || id}"`);
        setLoading(false);
        return;
      }

      // 2. Fetch fresh lyrics from LRCLIB (with optional translate skip)
      const translateParam = skipTranslation ? '&translate=false' : '';
      const res = await fetch(`http://localhost:3001/api/lyrics?url=${encodeURIComponent(urlInput)}${translateParam}`);
      const data = await res.json();
      
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to load lyrics.");
        setLyricsData([]);
        setSongTitle("");
      } else {
        setLyricsData(data.lyrics || data);
        setSongTitle(data.title || "");
      }
    } catch (err) {
      setErrorMsg("Failed to connect to the backend server. Make sure node server.js is running.");
      setLyricsData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveLyrics = async () => {
    if (!videoId || lyricsData.length === 0) return;
    const titleToSave = songTitle || videoId;
    setSaving(true);
    setSaveMsg("");

    try {
      const res = await fetch('http://localhost:3001/api/lyrics/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, title: titleToSave, lyrics: lyricsData })
      });
      const data = await res.json();
      if (res.ok) {
        setSaveMsg(`✓ Saved as "${data.filename || titleToSave}"`);
      } else {
        setSaveMsg(`✗ ${data.error || 'Save failed'}`);
      }
    } catch (err) {
      setSaveMsg("✗ Could not connect to server");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateLyric = (index, newEsText) => {
    setLyricsData(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], es: newEsText };
      return updated;
    });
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
            {songTitle || 'Synchronized Bilingual Lyrics Visualizer'}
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
              className="btn-primary"
            >
              {loading ? 'Loading...' : 'Load Song'}
            </button>
          </div>

          {/* Controls row: Skip Translation toggle + Save button */}
          <div className="controls-row">
            <label className="toggle-label">
              <span className="toggle-switch">
                <input
                  type="checkbox"
                  checked={skipTranslation}
                  onChange={(e) => setSkipTranslation(e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </span>
              Skip Auto-Translation
            </label>

            <button
              onClick={handleSaveLyrics}
              disabled={saving || lyricsData.length === 0}
              className="btn-save"
            >
              {saving ? 'Saving...' : '💾 Save Lyrics'}
            </button>
          </div>

          {errorMsg && <p style={{color: '#ef4444', marginTop: '0.75rem', fontSize: '0.9rem'}}>{errorMsg}</p>}
          {saveMsg && <p style={{color: saveMsg.startsWith('✓') ? '#4ade80' : '#ef4444', marginTop: '0.75rem', fontSize: '0.9rem'}}>{saveMsg}</p>}
        </div>
        <div className="glass-panel video-wrapper">
          <VideoPlayer videoId={videoId} onProgress={handleProgress} />
        </div>
      </div>
      
      <div className="lyrics-section glass-panel">
        <LyricsVisualizer
          lyrics={lyricsData}
          currentTime={currentTime}
          onUpdateLyric={handleUpdateLyric}
        />
      </div>
    </div>
  );
}

export default App;
