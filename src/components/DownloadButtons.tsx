import React from 'react';

interface DownloadButtonsProps {
  midiBlob: Blob | null;
  audioBlob: Blob | null;
  disabled?: boolean;
}

export const DownloadButtons: React.FC<DownloadButtonsProps> = ({
  midiBlob,
  audioBlob,
  disabled = false,
}) => {
  const handleDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', margin: '20px 0' }}>
      <button
        onClick={() => midiBlob && handleDownload(midiBlob, 'leaf-music.mid')}
        disabled={disabled || !midiBlob}
        style={{
          padding: '12px 24px',
          fontSize: '16px',
          backgroundColor: '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: disabled || !midiBlob ? 'not-allowed' : 'pointer',
          opacity: disabled || !midiBlob ? 0.6 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>⬇</span>
        <span>Download MIDI</span>
      </button>

      <button
        onClick={() => audioBlob && handleDownload(audioBlob, 'leaf-music.wav')}
        disabled={disabled || !audioBlob}
        style={{
          padding: '12px 24px',
          fontSize: '16px',
          backgroundColor: '#28a745',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: disabled || !audioBlob ? 'not-allowed' : 'pointer',
          opacity: disabled || !audioBlob ? 0.6 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>⬇</span>
        <span>Download WAV</span>
      </button>
    </div>
  );
};

