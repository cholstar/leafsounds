import React, { useState, useCallback, useEffect } from 'react';
import { ImageUpload } from './components/ImageUpload';
import { LeafCanvas } from './components/LeafCanvas';
import { MusicPlayer } from './components/MusicPlayer';
import { DownloadButtons } from './components/DownloadButtons';
import { PianoRoll } from './components/PianoRoll';
import { detectEdges } from './services/edgeDetection';
import { extractContours, getLargestContour } from './services/contourTracing';
import { mapContourToMusic, mapToScale, addHarmony } from './services/musicMapper';
import { generateMIDI } from './services/midiGenerator';
import { generateWAV, initializeAudio } from './services/audioGenerator';
import { Point, Note } from './types';
import './App.css';

function App() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [contour, setContour] = useState<Point[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [midiBlob, setMidiBlob] = useState<Blob | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cleanup image URL on unmount or when changing
  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  const processImage = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError(null);
    setContour([]);
    setNotes([]);
    setMidiBlob(null);
    setAudioBlob(null);

    try {
      // Create image URL for display
      const url = URL.createObjectURL(file);
      setImageUrl(url);
      setImageFile(file);

      // Load image to canvas for processing
      const img = new Image();
      img.src = url;

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // Create canvas and draw image
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to get canvas context');
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // Get image data
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      // Detect edges
      const edgeResult = detectEdges(imageData);

      // Extract contours
      const contours = extractContours(
        edgeResult.edgeMap,
        edgeResult.width,
        edgeResult.height
      );

      if (contours.length === 0) {
        throw new Error('No edges detected in the image. Please try a different image.');
      }

      // Get largest contour (main leaf edge)
      const largestContour = getLargestContour(contours);
      setContour(largestContour);

      // Map to music
      let musicNotes = mapContourToMusic(largestContour);
      
      // Map to pentatonic minor scale for more interesting character
      const pentatonicMinor = [0, 3, 5, 7, 10]; // A, C, D, E, G
      musicNotes = mapToScale(musicNotes, pentatonicMinor);
      
      // Add harmonic accompaniment for more beautiful, rich sound
      musicNotes = addHarmony(musicNotes);
      
      setNotes(musicNotes);

      // Generate MIDI
      try {
        const midi = generateMIDI(musicNotes);
        setMidiBlob(midi);
      } catch (midiError) {
        console.error('Error generating MIDI:', midiError);
        throw new Error(`Failed to generate MIDI: ${midiError instanceof Error ? midiError.message : 'Unknown error'}`);
      }

      // Initialize audio and generate WAV
      try {
        await initializeAudio();
        const wav = await generateWAV(musicNotes);
        setAudioBlob(wav);
      } catch (audioError) {
        console.error('Error generating audio:', audioError);
        // Don't fail completely if audio generation fails, MIDI is more important
        setError(`Warning: Audio generation failed, but MIDI was created. ${audioError instanceof Error ? audioError.message : ''}`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred';
      setError(errorMessage);
      console.error('Error processing image:', err);
      if (err instanceof Error && err.stack) {
        console.error('Stack trace:', err.stack);
      }
    } finally {
      setIsProcessing(false);
    }
  }, [imageUrl]);

  const handleImageLoad = useCallback(
    (file: File) => {
      processImage(file);
    },
    [processImage]
  );

  return (
    <div className="App">
      <header style={{ textAlign: 'center', padding: '40px 20px', backgroundColor: '#f8f9fa' }}>
        <h1 style={{ margin: '0 0 10px 0', fontSize: '48px', color: '#333' }}>
          🍃 Leaf Edge to Music
        </h1>
        <p style={{ margin: '0', fontSize: '18px', color: '#666' }}>
          Upload a leaf image and transform its edge pattern into music
        </p>
      </header>

      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px 20px' }}>
        <ImageUpload onImageLoad={handleImageLoad} disabled={isProcessing} />

        {error && (
          <div
            style={{
              margin: '20px 0',
              padding: '16px',
              backgroundColor: '#f8d7da',
              color: '#721c24',
              borderRadius: '6px',
              border: '1px solid #f5c6cb',
            }}
          >
            <strong>Error:</strong> {error}
          </div>
        )}

        {isProcessing && (
          <div style={{ textAlign: 'center', margin: '40px 0' }}>
            <div style={{ fontSize: '24px', marginBottom: '16px' }}>⏳</div>
            <div>Processing image and generating music...</div>
          </div>
        )}

        {imageUrl && !isProcessing && (
          <>
            <LeafCanvas imageUrl={imageUrl} contour={contour} />
            
            {notes.length > 0 && (
              <>
                <PianoRoll notes={notes} width={1000} height={500} />
                <MusicPlayer notes={notes} disabled={isProcessing} />
                <DownloadButtons
                  midiBlob={midiBlob}
                  audioBlob={audioBlob}
                  disabled={isProcessing}
                />
              </>
            )}
          </>
        )}

        {!imageUrl && !isProcessing && (
          <div style={{ textAlign: 'center', margin: '60px 0', color: '#666' }}>
            <div style={{ fontSize: '64px', marginBottom: '20px' }}>🎵</div>
            <div style={{ fontSize: '20px' }}>
              Upload a leaf image to get started
            </div>
          </div>
        )}
      </main>

      <footer style={{ textAlign: 'center', padding: '40px 20px', color: '#666', marginTop: '60px' }}>
        <p>Y-axis controls pitch • X-axis controls timing</p>
      </footer>
    </div>
  );
}

export default App;

