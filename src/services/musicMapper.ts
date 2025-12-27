import { Point, Note } from '../types';

/**
 * Sample contour points intelligently to create a musical melody
 * Uses adaptive sampling based on curvature and distance
 */
function sampleContour(contour: Point[], maxPoints: number = 200): Point[] {
  if (contour.length <= maxPoints) {
    return contour;
  }
  
  const sampled: Point[] = [contour[0]]; // Always include first point
  
  // Calculate curvature for each point
  const curvatures: number[] = new Array(contour.length).fill(0);
  for (let i = 1; i < contour.length - 1; i++) {
    const dx1 = contour[i].x - contour[i - 1].x;
    const dy1 = contour[i].y - contour[i - 1].y;
    const dx2 = contour[i + 1].x - contour[i].x;
    const dy2 = contour[i + 1].y - contour[i].y;
    
    const angle1 = Math.atan2(dy1, dx1);
    const angle2 = Math.atan2(dy2, dx2);
    const angleDiff = Math.abs(angle2 - angle1);
    curvatures[i] = Math.min(angleDiff, 2 * Math.PI - angleDiff);
  }
  
  // Adaptive sampling: keep more points where curvature is high
  const step = Math.ceil(contour.length / maxPoints);
  for (let i = step; i < contour.length; i += step) {
    // Always include points with high curvature
    if (curvatures[i] > 0.5 || i % (step * 2) === 0) {
      sampled.push(contour[i]);
    }
  }
  
  // Always include last point
  if (sampled[sampled.length - 1] !== contour[contour.length - 1]) {
    sampled.push(contour[contour.length - 1]);
  }
  
  return sampled;
}

/**
 * Normalize coordinates and map to musical parameters with better distribution
 */
export function mapContourToMusic(
  contour: Point[],
  minPitch: number = 48, // C3
  maxPitch: number = 84, // C6
  minDuration: number = 0.15, // seconds
  maxDuration: number = 0.6 // seconds
): Note[] {
  if (contour.length === 0) {
    return [];
  }
  
  // Sample contour intelligently for more musical results
  const sampledContour = sampleContour(contour, 300);
  
  // Find bounds
  let minX = sampledContour[0].x;
  let maxX = sampledContour[0].x;
  let minY = sampledContour[0].y;
  let maxY = sampledContour[0].y;
  
  for (const point of sampledContour) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  
  const rangeX = maxX - minX;
  const rangeY = maxY - minY;
  const pitchRange = maxPitch - minPitch;
  const durationRange = maxDuration - minDuration;
  
  // Use a more musical pitch distribution
  // Create a histogram to ensure we use the full range
  const pitchHistogram = new Array(pitchRange + 1).fill(0);
  
  // Map to notes with better smoothing and distribution
  const notes: Note[] = [];
  const smoothingWindow = 5; // Larger smoothing for more flowing melody
  
  // First pass: calculate all pitches with smoothing
  const smoothedPitches: number[] = [];
  for (let i = 0; i < sampledContour.length; i++) {
    // Calculate smoothed Y position with larger window
    let sumY = 0;
    let count = 0;
    for (let j = Math.max(0, i - smoothingWindow); j <= Math.min(sampledContour.length - 1, i + smoothingWindow); j++) {
      sumY += sampledContour[j].y;
      count++;
    }
    const smoothedY = sumY / count;
    
    // Map Y to pitch with better distribution
    // Use a more gradual curve to ensure full range usage
    const normalizedY = rangeY > 0 ? (smoothedY - minY) / rangeY : 0.5;
    // Use a sigmoid-like curve for more even distribution
    const curvedY = normalizedY < 0.5 
      ? 2 * normalizedY * normalizedY 
      : 1 - 2 * (1 - normalizedY) * (1 - normalizedY);
    
    const rawPitch = minPitch + (1 - curvedY) * pitchRange;
    smoothedPitches.push(rawPitch);
  }
  
  // Normalize pitches to use full range better
  const minRawPitch = Math.min(...smoothedPitches);
  const maxRawPitch = Math.max(...smoothedPitches);
  const rawPitchRange = maxRawPitch - minRawPitch;
  
  for (let i = 0; i < sampledContour.length; i++) {
    // Normalize pitch to use full range
    let normalizedPitch = rawPitchRange > 0 
      ? minPitch + ((smoothedPitches[i] - minRawPitch) / rawPitchRange) * pitchRange
      : (minPitch + maxPitch) / 2;
    
    // Add slight variation to prevent quantization to extremes
    normalizedPitch += (Math.random() - 0.5) * 0.3;
    const pitch = Math.round(normalizedPitch);
    
    // Calculate timing based on X progression
    const xProgress = rangeX > 0 ? (sampledContour[i].x - minX) / rangeX : i / sampledContour.length;
    // Create a more musical duration (8-15 seconds for typical leaf)
    const totalDuration = Math.max(8, Math.min(15, sampledContour.length * 0.03));
    const startTime = xProgress * totalDuration;
    
    // Calculate duration based on local curvature and spacing
    let duration = minDuration;
    if (i > 0) {
      const xSpacing = Math.abs(sampledContour[i].x - sampledContour[i - 1].x);
      const normalizedSpacing = rangeX > 0 ? Math.max(0.01, xSpacing / rangeX) : 0.1;
      duration = minDuration + normalizedSpacing * durationRange;
      
      // Longer notes on smoother, straighter sections
      const ySpacing = Math.abs(sampledContour[i].y - sampledContour[i - 1].y);
      const normalizedYSpacing = rangeY > 0 ? ySpacing / rangeY : 0.1;
      if (normalizedYSpacing < 0.03) {
        duration *= 1.5; // Much longer on very smooth sections
      }
      
      // Shorter notes on sharp turns
      if (i < sampledContour.length - 1) {
        const dx1 = sampledContour[i].x - sampledContour[i - 1].x;
        const dy1 = sampledContour[i].y - sampledContour[i - 1].y;
        const dx2 = sampledContour[i + 1].x - sampledContour[i].x;
        const dy2 = sampledContour[i + 1].y - sampledContour[i].y;
        const angle1 = Math.atan2(dy1, dx1);
        const angle2 = Math.atan2(dy2, dx2);
        const angleDiff = Math.abs(angle2 - angle1);
        const curvature = Math.min(angleDiff, 2 * Math.PI - angleDiff);
        
        if (curvature > 1.0) { // Sharp turn
          duration *= 0.7; // Shorter notes on sharp turns
        }
      }
    }
    
    // Calculate velocity based on edge characteristics
    let velocity = 75; // Base velocity
    if (i > 0 && i < sampledContour.length - 1) {
      const dx1 = sampledContour[i].x - sampledContour[i - 1].x;
      const dy1 = sampledContour[i].y - sampledContour[i - 1].y;
      const dx2 = sampledContour[i + 1].x - sampledContour[i].x;
      const dy2 = sampledContour[i + 1].y - sampledContour[i].y;
      
      const angle1 = Math.atan2(dy1, dx1);
      const angle2 = Math.atan2(dy2, dx2);
      const angleDiff = Math.abs(angle2 - angle1);
      const curvature = Math.min(angleDiff, 2 * Math.PI - angleDiff);
      
      // More expressive velocity mapping
      velocity = Math.round(65 + (curvature / Math.PI) * 50);
      velocity = Math.max(50, Math.min(120, velocity));
    }
    
    // Ensure all values are valid numbers
    const validPitch = Math.max(minPitch, Math.min(maxPitch, Math.round(pitch)));
    const validStartTime = Math.max(0, startTime);
    const validDuration = Math.max(0.1, Math.min(maxDuration, duration));
    const validVelocity = Math.max(50, Math.min(120, Math.round(velocity)));
    
    notes.push({
      pitch: validPitch,
      startTime: validStartTime,
      duration: validDuration,
      velocity: validVelocity,
    });
  }
  
  // Set duration for last note
  if (notes.length > 0) {
    notes[notes.length - 1].duration = maxDuration;
  }
  
  return notes;
}

/**
 * Map notes to a musical scale for more harmonic results
 * Uses a softer quantization that preserves more of the original pitch variation
 */
export function mapToScale(notes: Note[], scale: number[] = [0, 3, 5, 7, 10]): Note[] {
  // Pentatonic minor scale by default
  return notes
    .filter(note => typeof note.pitch === 'number' && !isNaN(note.pitch) && note.pitch >= 0 && note.pitch <= 127)
    .map(note => {
      const pitch = Math.round(note.pitch);
      const octave = Math.floor(pitch / 12);
      const semitone = pitch % 12;
      
      // Find closest scale degree, but only quantize if far from scale
      let closestSemitone = scale[0];
      let minDist = Math.abs(semitone - scale[0]);
      
      for (const scaleSemitone of scale) {
        const dist = Math.abs(semitone - scaleSemitone);
        if (dist < minDist) {
          minDist = dist;
          closestSemitone = scaleSemitone;
        }
      }
      
      // Only quantize if more than 1 semitone away (preserves more variation)
      const newPitch = minDist > 1 
        ? octave * 12 + closestSemitone
        : pitch; // Keep original if close to scale
      
      return {
        ...note,
        pitch: Math.max(0, Math.min(127, newPitch)),
      };
    });
}

/**
 * Add harmonic accompaniment to make the music more beautiful
 * Creates gentle chord progressions based on the melody
 */
export function addHarmony(notes: Note[]): Note[] {
  if (notes.length === 0) return notes;
  
  const harmonyNotes: Note[] = [...notes];
  
  // Group notes into time segments for chord analysis
  const segments: Note[][] = [];
  let currentSegment: Note[] = [];
  let currentTime = 0;
  const segmentDuration = 2.0; // 2 second segments
  
  for (const note of notes) {
    if (note.startTime >= currentTime + segmentDuration) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
      }
      currentSegment = [note];
      currentTime = note.startTime;
    } else {
      currentSegment.push(note);
    }
  }
  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }
  
  // Add harmony notes for each segment
  for (const segment of segments) {
    if (segment.length === 0) continue;
    
    // Find the root note (most common pitch class in segment)
    const pitchClasses = new Map<number, number>();
    for (const note of segment) {
      const pc = note.pitch % 12;
      pitchClasses.set(pc, (pitchClasses.get(pc) || 0) + 1);
    }
    
    let rootPitchClass = 0;
    let maxCount = 0;
    for (const [pc, count] of pitchClasses) {
      if (count > maxCount) {
        maxCount = count;
        rootPitchClass = pc;
      }
    }
    
    // Create a gentle chord (root + 5th, one octave lower, quieter)
    const segmentStartTime = Math.min(...segment.map(n => n.startTime));
    const segmentEndTime = Math.max(...segment.map(n => n.startTime + n.duration));
    const segmentDuration = segmentEndTime - segmentStartTime;
    
    // Root note (one octave lower)
    const rootOctave = Math.floor(segment[0].pitch / 12) - 1;
    const rootPitch = rootOctave * 12 + rootPitchClass;
    
    // Fifth (7 semitones above root)
    const fifthPitch = rootPitch + 7;
    
    // Add harmony notes (softer, longer)
    if (rootPitch >= 36 && rootPitch <= 84) { // C2 to C6
      harmonyNotes.push({
        pitch: rootPitch,
        startTime: segmentStartTime,
        duration: segmentDuration * 0.8,
        velocity: 50, // Much quieter
      });
    }
    
    if (fifthPitch >= 36 && fifthPitch <= 84) {
      harmonyNotes.push({
        pitch: fifthPitch,
        startTime: segmentStartTime + segmentDuration * 0.1, // Slight delay
        duration: segmentDuration * 0.7,
        velocity: 45, // Even quieter
      });
    }
  }
  
  // Sort by start time
  return harmonyNotes.sort((a, b) => a.startTime - b.startTime);
}

