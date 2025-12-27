import React, { useRef, useEffect, useState } from 'react';
import { Note } from '../types';

interface PianoRollProps {
  notes: Note[];
  width?: number;
  height?: number;
}

// MIDI note names for display
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function getNoteName(midiNote: number): string {
  const octave = Math.floor(midiNote / 12) - 1;
  const note = midiNote % 12;
  return `${NOTE_NAMES[note]}${octave}`;
}

function getNoteColor(velocity: number): string {
  // Color based on velocity: darker = higher velocity
  const intensity = Math.round((velocity / 127) * 255);
  // Blue to purple gradient based on velocity
  return `rgb(${100 + intensity * 0.3}, ${150 + intensity * 0.2}, ${200 + intensity * 0.3})`;
}

export const PianoRoll: React.FC<PianoRollProps> = ({
  notes,
  width = 1000,
  height = 600,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredNote, setHoveredNote] = useState<Note | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || notes.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Calculate dimensions
    const keyWidth = 60; // Width for piano keys on left
    const timeAreaWidth = width - keyWidth;
    const timeAreaHeight = height - 40; // Space for time labels
    const keyHeight = timeAreaHeight / 88; // 88 keys on a piano (A0 to C8)

    // Find time range
    const maxTime = notes.length > 0
      ? Math.max(...notes.map(n => n.startTime + n.duration))
      : 10;
    const timeScale = timeAreaWidth / maxTime;

    // Find pitch range (MIDI notes 0-127, but we'll show a relevant range)
    const minPitch = notes.length > 0 ? Math.min(...notes.map(n => n.pitch)) : 48;
    const maxPitch = notes.length > 0 ? Math.max(...notes.map(n => n.pitch)) : 84;
    const pitchRange = maxPitch - minPitch + 1;
    const displayedKeyHeight = timeAreaHeight / pitchRange;

    // Draw piano keys background
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(0, 0, keyWidth, timeAreaHeight);

    // Draw black and white keys
    for (let pitch = minPitch; pitch <= maxPitch; pitch++) {
      const y = (pitch - minPitch) * displayedKeyHeight;
      const note = pitch % 12;
      const isBlackKey = [1, 3, 6, 8, 10].includes(note); // C#, D#, F#, G#, A#

      if (isBlackKey) {
        ctx.fillStyle = '#333';
        ctx.fillRect(0, y, keyWidth * 0.6, displayedKeyHeight);
      } else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, y, keyWidth, displayedKeyHeight);
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, y, keyWidth, displayedKeyHeight);
      }

      // Draw note name
      if (!isBlackKey) {
        ctx.fillStyle = '#666';
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(getNoteName(pitch), keyWidth - 5, y + displayedKeyHeight - 2);
      }
    }

    // Draw time grid
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    const timeStep = Math.max(1, Math.ceil(maxTime / 20)); // ~20 grid lines
    for (let t = 0; t <= maxTime; t += timeStep) {
      const x = keyWidth + t * timeScale;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, timeAreaHeight);
      ctx.stroke();

      // Time label
      ctx.fillStyle = '#666';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(t.toFixed(1) + 's', x, timeAreaHeight + 15);
    }

    // Draw notes
    for (const note of notes) {
      const pitchY = (note.pitch - minPitch) * displayedKeyHeight;
      const startX = keyWidth + note.startTime * timeScale;
      const noteWidth = note.duration * timeScale;
      const noteHeight = displayedKeyHeight * 0.9; // Slightly smaller than key height

      // Draw note rectangle
      ctx.fillStyle = getNoteColor(note.velocity);
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 1;
      ctx.fillRect(startX, pitchY, noteWidth, noteHeight);
      ctx.strokeRect(startX, pitchY, noteWidth, noteHeight);

      // Draw velocity indicator (darker border for higher velocity)
      if (note.velocity > 100) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.strokeRect(startX, pitchY, noteWidth, noteHeight);
      }
    }

    // Draw hover highlight
    if (hoveredNote) {
      const pitchY = (hoveredNote.pitch - minPitch) * displayedKeyHeight;
      const startX = keyWidth + hoveredNote.startTime * timeScale;
      const noteWidth = hoveredNote.duration * timeScale;
      const noteHeight = displayedKeyHeight * 0.9;

      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 3;
      ctx.strokeRect(startX - 1, pitchY - 1, noteWidth + 2, noteHeight + 2);
    }
  }, [notes, width, height, hoveredNote]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || notes.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setMousePos({ x, y });

    // Find which note is under the cursor
    const keyWidth = 60;
    const timeAreaWidth = width - keyWidth;
    const timeAreaHeight = height - 40;

    const minPitch = notes.length > 0 ? Math.min(...notes.map(n => n.pitch)) : 48;
    const maxPitch = notes.length > 0 ? Math.max(...notes.map(n => n.pitch)) : 84;
    const pitchRange = maxPitch - minPitch + 1;
    const displayedKeyHeight = timeAreaHeight / pitchRange;

    const maxTime = notes.length > 0
      ? Math.max(...notes.map(n => n.startTime + n.duration))
      : 10;
    const timeScale = timeAreaWidth / maxTime;

    if (x > keyWidth && y < timeAreaHeight) {
      const time = (x - keyWidth) / timeScale;
      const pitch = Math.floor((y / timeAreaHeight) * pitchRange) + minPitch;

      // Find note at this position
      const hovered = notes.find(note =>
        note.pitch === pitch &&
        time >= note.startTime &&
        time <= note.startTime + note.duration
      );

      setHoveredNote(hovered || null);
    } else {
      setHoveredNote(null);
    }
  };

  const handleMouseLeave = () => {
    setHoveredNote(null);
    setMousePos(null);
  };

  if (notes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
        No notes to display. Upload an image to generate music.
      </div>
    );
  }

  // Calculate statistics
  const pitchRange = notes.length > 0
    ? `${getNoteName(Math.min(...notes.map(n => n.pitch)))} - ${getNoteName(Math.max(...notes.map(n => n.pitch)))}`
    : 'N/A';
  const timeRange = notes.length > 0
    ? (Math.max(...notes.map(n => n.startTime + n.duration))).toFixed(2) + 's'
    : 'N/A';
  const avgVelocity = notes.length > 0
    ? Math.round(notes.reduce((sum, n) => sum + n.velocity, 0) / notes.length)
    : 0;

  return (
    <div style={{ margin: '20px 0' }}>
      <div style={{ marginBottom: '12px', display: 'flex', gap: '20px', fontSize: '14px', color: '#666' }}>
        <div><strong>Notes:</strong> {notes.length}</div>
        <div><strong>Pitch Range:</strong> {pitchRange}</div>
        <div><strong>Duration:</strong> {timeRange}</div>
        <div><strong>Avg Velocity:</strong> {avgVelocity}</div>
      </div>

      <div style={{ position: 'relative', border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden' }}>
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ display: 'block', cursor: hoveredNote ? 'pointer' : 'default' }}
        />

        {hoveredNote && mousePos && (
          <div
            style={{
              position: 'absolute',
              left: `${mousePos.x + 10}px`,
              top: `${mousePos.y + 10}px`,
              backgroundColor: 'rgba(0, 0, 0, 0.9)',
              color: 'white',
              padding: '8px 12px',
              borderRadius: '4px',
              fontSize: '12px',
              pointerEvents: 'none',
              zIndex: 1000,
              fontFamily: 'monospace',
            }}
          >
            <div><strong>Note:</strong> {getNoteName(hoveredNote.pitch)} (MIDI {hoveredNote.pitch})</div>
            <div><strong>Time:</strong> {hoveredNote.startTime.toFixed(2)}s - {(hoveredNote.startTime + hoveredNote.duration).toFixed(2)}s</div>
            <div><strong>Duration:</strong> {hoveredNote.duration.toFixed(2)}s</div>
            <div><strong>Velocity:</strong> {hoveredNote.velocity}</div>
          </div>
        )}
      </div>

      <div style={{ marginTop: '8px', fontSize: '12px', color: '#999' }}>
        Hover over notes to see details. Color intensity indicates velocity.
      </div>
    </div>
  );
};

