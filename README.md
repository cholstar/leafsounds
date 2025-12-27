# Leaf Edge to Music

A web application that transforms leaf images into music by detecting the edge pattern and mapping it to musical notes.

## Features

- **Image Upload**: Drag and drop or click to upload leaf images
- **Edge Detection**: Automatic edge detection using Canny algorithm
- **Contour Tracing**: Extracts the leaf edge pattern
- **Music Generation**: Maps edge coordinates to musical notes
  - Y-axis controls pitch (higher = higher pitch)
  - X-axis controls timing/rhythm
- **Audio Playback**: Play generated music in the browser
- **Export**: Download MIDI and WAV files

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## How It Works

1. **Image Processing**: The uploaded image is converted to grayscale and processed for edge detection
2. **Edge Detection**: Uses Canny edge detection algorithm to find edges
3. **Contour Tracing**: Traces the edge to extract ordered coordinate points
4. **Music Mapping**: 
   - Y-coordinates are mapped to MIDI pitch values (C3 to C6 range)
   - X-coordinates control the timing and rhythm
   - Notes are mapped to a major scale for harmonic results
5. **Audio Generation**: Creates MIDI and WAV files for playback and download

## Technology Stack

- React + TypeScript
- Vite
- Tone.js (audio synthesis)
- midi-writer-js (MIDI file generation)
- Canvas API (image processing)

## License

MIT

