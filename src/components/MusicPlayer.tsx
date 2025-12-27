import React, { useState, useEffect } from 'react';
import { playNotes, stopPlayback } from '../services/audioGenerator';
import { Note } from '../types';

interface MusicPlayerProps {
  notes: Note[];
  disabled?: boolean;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({ notes, disabled = false }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (notes.length > 0) {
      const lastNote = notes[notes.length - 1];
      setDuration(lastNote.startTime + lastNote.duration);
    }
  }, [notes]);

  useEffect(() => {
    if (isPlaying && duration > 0) {
      const interval = setInterval(() => {
        setProgress((prev) => {
          const newProgress = prev + 0.1;
          if (newProgress >= duration) {
            setIsPlaying(false);
            return duration;
          }
          return newProgress;
        });
      }, 100);

      return () => clearInterval(interval);
    }
  }, [isPlaying, duration]);

  const handlePlay = async () => {
    if (notes.length === 0 || disabled) return;

    try {
      if (isPlaying) {
        stopPlayback();
        setIsPlaying(false);
      } else {
        // Initialize audio on first play (browser requires user interaction)
        await playNotes(notes);
        setIsPlaying(true);
        setProgress(0);
      }
    } catch (error) {
      console.error('Error playing music:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to play music: ${errorMsg}. Please ensure audio is enabled and try clicking the play button again.`);
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    stopPlayback();
    setIsPlaying(false);
    setProgress(0);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ margin: '20px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <button
          onClick={handlePlay}
          disabled={disabled || notes.length === 0}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            fontWeight: 'bold',
            backgroundColor: isPlaying ? '#dc3545' : '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: disabled || notes.length === 0 ? 'not-allowed' : 'pointer',
            opacity: disabled || notes.length === 0 ? 0.6 : 1,
          }}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        
        <button
          onClick={handleStop}
          disabled={disabled || notes.length === 0}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            backgroundColor: '#6c757d',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: disabled || notes.length === 0 ? 'not-allowed' : 'pointer',
            opacity: disabled || notes.length === 0 ? 0.6 : 1,
          }}
        >
          ⏹ Stop
        </button>

        <div style={{ flex: 1, minWidth: '200px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span style={{ fontSize: '12px', color: '#666' }}>
              {formatTime(progress)}
            </span>
            <span style={{ fontSize: '12px', color: '#666' }}>
              {formatTime(duration)}
            </span>
          </div>
          <div
            style={{
              width: '100%',
              height: '8px',
              backgroundColor: '#e0e0e0',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${duration > 0 ? (progress / duration) * 100 : 0}%`,
                height: '100%',
                backgroundColor: '#007bff',
                transition: 'width 0.1s linear',
              }}
            />
          </div>
        </div>
      </div>
      
      {notes.length > 0 && (
        <div style={{ marginTop: '12px', fontSize: '14px', color: '#666' }}>
          {notes.length} notes generated
        </div>
      )}
    </div>
  );
};

