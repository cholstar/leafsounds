import { Note } from '../types';
// @ts-ignore - midi-writer-js doesn't have types
import MidiWriter from 'midi-writer-js';

/**
 * Generate MIDI file from notes
 */
export function generateMIDI(notes: Note[]): Blob {
  if (notes.length === 0) {
    throw new Error('No notes to generate MIDI from');
  }
  
  const track = new MidiWriter.Track();
  
  // Set tempo (120 BPM)
  track.setTempo(120);
  
  // Convert notes to MIDI events with proper timing
  // midi-writer-js uses relative timing, so we need to calculate deltas
  const sortedNotes = [...notes]
    .filter(note => 
      typeof note.pitch === 'number' && 
      !isNaN(note.pitch) && 
      note.pitch >= 0 && 
      note.pitch <= 127 &&
      typeof note.duration === 'number' &&
      !isNaN(note.duration) &&
      note.duration > 0
    )
    .sort((a, b) => a.startTime - b.startTime);
  
  if (sortedNotes.length === 0) {
    throw new Error('No valid notes to generate MIDI from');
  }
  
  let lastEndTime = 0;
  
  for (const note of sortedNotes) {
    // Calculate wait time (delta time from last event)
    const waitTime = Math.max(0, note.startTime - lastEndTime);
    
    // Convert time to ticks (480 ticks per quarter note at 120 BPM)
    // At 120 BPM: 2 beats/second = 960 ticks/second
    const waitTicks = Math.max(0, Math.round(waitTime * 960));
    const durationTicks = Math.max(1, Math.round(note.duration * 960));
    
    try {
      // midi-writer-js NoteEvent constructor
      // pitch should be an array of MIDI note numbers (0-127)
      // duration is a string like "T480" (ticks) or "4" (quarter notes)
      // velocity is 1-127
      // wait is optional and should be a string like "T480" for ticks
      const pitchValue = Math.round(Math.max(0, Math.min(127, note.pitch)));
      const velocityValue = Math.round(Math.max(1, Math.min(127, note.velocity || 80)));
      
      const noteEventOptions: any = {
        pitch: [pitchValue],
        duration: `T${durationTicks}`,
        velocity: velocityValue,
      };
      
      // Add wait time if there's a gap before this note
      if (waitTicks > 0) {
        noteEventOptions.wait = `T${waitTicks}`;
      }
      
      const noteEvent = new MidiWriter.NoteEvent(noteEventOptions);
      track.addEvent(noteEvent);
      
      lastEndTime = note.startTime + note.duration;
    } catch (error) {
      console.error('Error creating MIDI note event:', error, {
        pitch: note.pitch,
        duration: note.duration,
        velocity: note.velocity,
        waitTicks,
        durationTicks,
      });
      // Continue with next note instead of failing completely
    }
  }
  
  const write = new MidiWriter.Writer(track);
  const midiData = write.buildFile();
  
  return new Blob([midiData], { type: 'audio/midi' });
}

