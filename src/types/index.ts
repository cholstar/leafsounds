export interface Point {
  x: number;
  y: number;
}

export interface Note {
  pitch: number; // MIDI note number (0-127)
  startTime: number; // Start time in seconds
  duration: number; // Duration in seconds
  velocity: number; // Velocity (0-127)
}

export interface EdgeDetectionResult {
  edgeMap: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface MusicGenerationResult {
  notes: Note[];
  midiBlob: Blob;
  audioBlob?: Blob;
}

