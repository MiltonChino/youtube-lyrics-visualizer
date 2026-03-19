import React, { useEffect, useRef, useState } from 'react';
import YouTube from 'react-youtube';

const VideoPlayer = ({ videoId, onProgress }) => {
  const playerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let interval;
    if (isPlaying) {
      interval = setInterval(async () => {
        if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
          try {
            const time = await playerRef.current.getCurrentTime();
            if (time !== undefined && time !== null) {
              onProgress({ playedSeconds: time });
            }
          } catch (e) {}
        }
      }, 50); // Faster polling for smoother lyrics sync
    }
    return () => clearInterval(interval);
  }, [isPlaying, onProgress]);

  const onReady = (event) => {
    playerRef.current = event.target;
  };

  const onStateChange = async (event) => {
    // 1 is PLAYING
    if (event.data === 1) {
      setIsPlaying(true);
    } else {
      if (isPlaying) setIsPlaying(false);
      // Ensure we push an exact frame sync when paused or seeking
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const time = await playerRef.current.getCurrentTime();
          if (time !== undefined && time !== null) {
            onProgress({ playedSeconds: time });
          }
        } catch (e) {}
      }
    }
  };

  const opts = {
    height: '100%',
    width: '100%',
    playerVars: {
      autoplay: 0,
      rel: 0,
    },
  };

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <YouTube 
        videoId={videoId} 
        opts={opts} 
        onReady={onReady} 
        onStateChange={onStateChange}
        style={{ width: '100%', height: '100%' }}
        iframeClassName="youtube-iframe"
      />
    </div>
  );
};

export default VideoPlayer;
