import * as Tone from 'tone';
import { Note } from '../types';

let synth: Tone.PolySynth | null = null;

/**
 * Initialize audio context and synthesizer
 */
let reverb: Tone.Reverb | null = null;
let delay: Tone.FeedbackDelay | null = null;

export async function initializeAudio(): Promise<void> {
  if (synth) {
    return;
  }
  
  // Start Tone.js audio context (requires user interaction in modern browsers)
  await Tone.start();
  
  // Create a more interesting synth with richer timbre
  synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: {
      type: 'sawtooth', // Richer harmonic content than sine
    },
    envelope: {
      attack: 0.02,
      decay: 0.2,
      sustain: 0.4,
      release: 0.4,
    },
    filter: {
      Q: 1,
      frequency: 2000,
      type: 'lowpass',
    },
  });
  
  // Add reverb for depth and space
  reverb = new Tone.Reverb({
    roomSize: 0.7,
    damping: 0.5,
    wet: 0.3,
  });
  
  // Generate reverb impulse (async, but we'll do it in background)
  reverb.generate().catch(err => {
    console.warn('Reverb generation failed, continuing without reverb:', err);
  });
  
  // Add a subtle delay for movement
  delay = new Tone.FeedbackDelay({
    delayTime: '8n',
    feedback: 0.2,
    wet: 0.15,
  });
  
  // Chain: synth -> delay -> reverb -> destination
  synth.connect(delay);
  delay.connect(reverb);
  reverb.toDestination();
}

/**
 * Play notes using Tone.js
 */
export async function playNotes(notes: Note[]): Promise<void> {
  if (!synth) {
    await initializeAudio();
  }
  
  if (!synth) {
    throw new Error('Failed to initialize audio');
  }
  
  // Ensure audio context is started (required for browser autoplay policies)
  if (Tone.context.state !== 'running') {
    await Tone.start();
  }
  
  // Stop any currently playing notes
  synth.releaseAll();
  
  // Start Tone's transport to schedule notes
  Tone.Transport.start();
  
  // Get current transport time
  const now = Tone.now();
  
  console.log(`Playing ${notes.length} notes, starting at ${now.toFixed(2)}`);
  
  // Schedule all notes relative to now
  for (const note of notes) {
    // PolySynth accepts MIDI note numbers directly
    // Schedule note at current time + note's start time
    const scheduleTime = now + note.startTime;
    
    // Ensure schedule time is in the future
    if (scheduleTime >= now) {
      synth.triggerAttackRelease(
        note.pitch,
        note.duration,
        scheduleTime,
        note.velocity / 127
      );
    } else {
      console.warn(`Note scheduled in the past, skipping: ${scheduleTime} < ${now}`);
    }
  }
  
  console.log('All notes scheduled');
}

/**
 * Stop playback
 */
export function stopPlayback(): void {
  if (synth) {
    synth.releaseAll();
  }
  // Stop transport to cancel scheduled events
  Tone.Transport.stop();
  Tone.Transport.cancel();
}

/**
 * Generate WAV file from notes using Web Audio API
 */
export async function generateWAV(notes: Note[]): Promise<Blob> {
  if (notes.length === 0) {
    throw new Error('No notes to generate audio from');
  }
  
  // Calculate total duration
  const duration = notes.length > 0
    ? notes[notes.length - 1].startTime + notes[notes.length - 1].duration + 1
    : 1;
  
  const sampleRate = 44100;
  const length = Math.ceil(duration * sampleRate);
  const offlineContext = new OfflineAudioContext(2, length, sampleRate);
  
  // Create oscillator and gain nodes for each note
  const scheduledNotes: { oscillator: OscillatorNode; gain: GainNode }[] = [];
  
  // Create reverb and delay for richer sound
  const convolver = offlineContext.createConvolver();
  const delayNode = offlineContext.createDelay(0.3);
  const delayGain = offlineContext.createGain();
  const reverbGain = offlineContext.createGain();
  const masterGain = offlineContext.createGain();
  const delayFeedback = offlineContext.createGain();
  
  delayGain.gain.value = 0.15; // Delay send level (match browser)
  reverbGain.gain.value = 0.3; // Reverb send level (match Tone.js reverb wet: 0.3)
  delayFeedback.gain.value = 0.2; // Delay feedback (match Tone.js delay feedback: 0.2)
  masterGain.gain.value = 0.85; // Master volume to prevent clipping
  
  // Simple reverb impulse (white noise burst with decay)
  const impulseLength = Math.floor(offlineContext.sampleRate * 0.5);
  const impulse = offlineContext.createBuffer(2, impulseLength, offlineContext.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < impulseLength; i++) {
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLength, 2);
    }
  }
  convolver.buffer = impulse;
  
  // Connect effects chain matching browser: synth -> delay -> reverb -> destination
  // Delay time: '8n' at 120 BPM = 0.25 seconds, but we'll use a shorter delay
  delayNode.delayTime.value = 0.125; // 8th note delay (120 BPM = 0.25s per beat, 8n = 0.125s)
  delayNode.connect(delayFeedback);
  delayFeedback.connect(delayNode); // Feedback loop
  delayNode.connect(delayGain);
  delayGain.connect(convolver);
  convolver.connect(reverbGain);
  reverbGain.connect(offlineContext.destination);
  
  // Master gain goes to destination (dry signal)
  masterGain.connect(offlineContext.destination);
  // Also send master to delay for wet signal
  masterGain.connect(delayNode);
  
  for (const note of notes) {
    const oscillator = offlineContext.createOscillator();
    const gainNode = offlineContext.createGain();
    const filterNode = offlineContext.createBiquadFilter();
    
    // Set frequency from MIDI pitch
    const frequency = Tone.Frequency(note.pitch, 'midi').toFrequency();
    oscillator.frequency.value = frequency;
    
    // Use sawtooth to match browser playback (Tone.js PolySynth default)
    oscillator.type = 'sawtooth';
    
    // Add filter to match Tone.js synth filter settings
    filterNode.type = 'lowpass';
    filterNode.frequency.value = 2000; // Match Tone.js filter frequency
    filterNode.Q.value = 1;
    
    // Set volume from velocity - match Tone.js envelope
    const volume = (note.velocity / 127) * 0.7; // Match browser volume levels
    const attackTime = 0.02; // Match Tone.js envelope attack
    const decayTime = 0.2; // Match Tone.js envelope decay
    const sustainLevel = 0.4; // Match Tone.js envelope sustain
    const releaseTime = 0.4; // Match Tone.js envelope release
    
    const sustainStart = note.startTime + attackTime;
    const releaseStart = Math.max(sustainStart, note.startTime + note.duration - releaseTime);
    
    // Envelope matching Tone.js: attack -> decay -> sustain -> release
    gainNode.gain.setValueAtTime(0, note.startTime);
    gainNode.gain.linearRampToValueAtTime(volume, sustainStart); // Attack
    gainNode.gain.linearRampToValueAtTime(volume * sustainLevel, sustainStart + decayTime); // Decay to sustain
    gainNode.gain.setValueAtTime(volume * sustainLevel, releaseStart); // Sustain
    gainNode.gain.exponentialRampToValueAtTime(0.001, note.startTime + note.duration); // Release
    
    // Filter envelope matching Tone.js behavior
    filterNode.frequency.setValueAtTime(2000, note.startTime);
    filterNode.frequency.setValueAtTime(2000, note.startTime + note.duration);
    
    // Connect: oscillator -> filter -> gain -> master
    oscillator.connect(filterNode);
    filterNode.connect(gainNode);
    gainNode.connect(masterGain);
    
    oscillator.start(note.startTime);
    oscillator.stop(note.startTime + note.duration);
    
    scheduledNotes.push({ oscillator, gain: gainNode });
  }
  
  // Render audio
  const buffer = await offlineContext.startRendering();
  
  // Convert to WAV
  const wav = audioBufferToWav(buffer);
  return new Blob([wav], { type: 'audio/wav' });
}

/**
 * Convert AudioBuffer to WAV format
 */
function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const length = buffer.length;
  const numberOfChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const arrayBuffer = new ArrayBuffer(44 + length * numberOfChannels * 2);
  const view = new DataView(arrayBuffer);
  const channels: Float32Array[] = [];
  
  for (let i = 0; i < numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }
  
  // WAV header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * numberOfChannels * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numberOfChannels * 2, true);
  view.setUint16(32, numberOfChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * numberOfChannels * 2, true);
  
  // Convert float samples to 16-bit PCM
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, channels[channel][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
      offset += 2;
    }
  }
  
  return arrayBuffer;
}

