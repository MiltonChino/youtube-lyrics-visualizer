import { useEffect, useRef, useState } from 'react';

const LyricsVisualizer = ({ lyrics, currentTime, onUpdateLyric }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const esSectionRef = useRef(null);
  const enSectionRef = useRef(null);
  const esLineRefs = useRef([]);
  const enLineRefs = useRef([]);

  // Determine active lyric index based on current time
  useEffect(() => {
    let index = 0;
    for (let i = lyrics.length - 1; i >= 0; i--) {
      if (currentTime >= lyrics[i].time - 0.2) {
        index = i;
        break;
      }
    }
    if (index !== activeIndex) {
      setActiveIndex(index);
    }
  }, [currentTime, lyrics, activeIndex]);

  // Handle auto-scroll synchronization (skip when editing)
  useEffect(() => {
    if (editMode) return;

    // Scroll Spanish lyric into center
    if (esLineRefs.current[activeIndex]) {
      esLineRefs.current[activeIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
    // Scroll English lyric into center
    if (enLineRefs.current[activeIndex]) {
      enLineRefs.current[activeIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }, [activeIndex, editMode]);

  const handleEsChange = (index, value) => {
    if (onUpdateLyric) {
      onUpdateLyric(index, value);
    }
  };

  return (
    <>
      {/* Spanish Column */}
      <div className="lyric-column" ref={esSectionRef}>
        <div className="lyric-column-header">
          <h2>Español</h2>
          <button
            className={`btn-edit ${editMode ? 'active' : ''}`}
            onClick={() => setEditMode(!editMode)}
            title={editMode ? 'Stop editing' : 'Edit translations'}
          >
            {editMode ? '✓ Done' : '✏️ Edit'}
          </button>
        </div>
        <div className="lyrics-scroll-area">
          {lyrics.map((lyric, index) => (
            <div 
              key={`es-${index}`}
              ref={(el) => (esLineRefs.current[index] = el)}
              className={`lyric-line ${index === activeIndex ? 'active' : ''}`}
            >
              {editMode ? (
                <input
                  type="text"
                  className="lyric-edit-input"
                  value={lyric.es}
                  onChange={(e) => handleEsChange(index, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                lyric.es
              )}
            </div>
          ))}
        </div>
      </div>

      {/* English Column */}
      <div className="lyric-column" ref={enSectionRef}>
        <div className="lyric-column-header">
          <h2>English</h2>
        </div>
        <div className="lyrics-scroll-area">
          {lyrics.map((lyric, index) => (
            <div 
              key={`en-${index}`}
              ref={(el) => (enLineRefs.current[index] = el)}
              className={`lyric-line ${index === activeIndex ? 'active' : ''}`}
            >
              {lyric.en}
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default LyricsVisualizer;
