// =====================================================================
//  beatline-songs.js: the four songs of "Beatline Junction", as data
// ---------------------------------------------------------------------
//  A song here is a list of SECTIONS. One section is one pattern in the
//  MUSIC tab: two bars, 32 steps, each step a 16th note. A section says
//
//    chords   two chords (one per bar) or four (one per half bar)
//    mel      the tune, 32 steps:  a note name, "." (carry on) or "=" (stop)
//    bass / arp / drums / pad   which ready-made part to play under it
//             (the parts live in beatline-sound.js)
//
//  and `order` strings the sections into the whole song. Writing songs
//  as chords plus a tune keeps them in key and lets one script build the
//  bass, the harmony and the drums for all four.
//
//  Nobody has heard these songs. They were written by an AI that cannot
//  listen, so they are checked by structure instead (every note in the
//  key or a declared exception, every bar the right length, each part
//  on its own channel). Trust your ears over this file.
//
//  `slow` is the practice tempo (three quarters, and a whole number).
// =====================================================================

export const SONGS = [
  {
    id: 'morning', title: 'Morning Local', bpm: 96, slow: 72, key: 'C major', scale: 'C D E F G A B', extra: '',
    blurb: 'The first train of the day. Slow, sunny, one note at a time.',
    lead: 'flute', bass: 'two', arp: 'eight', drums: ['soft', 'soft'], pad: true, base: 0,
    sections: {
      intro: { chords: ['C', 'G'], mel: '', arp: 'none', drums: ['count', 'softfill'] },
      a: { chords: ['C', 'Am'], mel: 'E5 . . . G5 . . . C6 . . . G5 . E5 . | A5 . . . C6 . . . E6 . . . C6 . A5 .' },
      a2: { chords: ['F', 'G'], mel: 'F5 . . . A5 . . . C6 . A5 . F5 . . . | G5 . . . B5 . . . D6 . . . . . . .', drums: ['soft', 'softfill'] },
      b: { chords: ['Am', 'Em'], mel: 'A5 . C6 . E6 . . . D6 . C6 . A5 . . . | G5 . B5 . E6 . . . D6 . B5 . G5 . . .', bass: 'bounce' },
      b2: { chords: ['F', 'G'], mel: 'F5 . A5 . C6 . . . A5 . C6 . F6 . . . | G6 . . . F6 . D6 . G5 . . . . . . .', bass: 'bounce', drums: ['soft', 'softfill'] },
      c: { chords: ['F', 'C'], mel: 'A5 . . C6 . . A5 . F5 . . . A5 . . . | G5 . . C6 . . G5 . E5 . . . G5 . . .', arp: 'broken' },
      c2: { chords: ['Dm', 'G'], mel: 'F5 . . A5 . . D6 . F6 . . . D6 . . . | D6 . . . B5 . . . G5 . A5 . B5 . D6 .', arp: 'broken', drums: ['soft', 'softfill'] },
      outro: { chords: ['C', 'C'], mel: 'C6 . . . G5 . . . E5 . . . G5 . . . | C6 . . . . . . . . . . . = . . .', drums: ['soft', 'end'], bass: 'long' },
    },
    order: ['intro', 'a', 'a2', 'b', 'b2', 'a', 'a2', 'c', 'c2', 'a', 'a2', 'outro'],
  },
  {
    id: 'harbour', title: 'Harbour Hop', bpm: 120, slow: 90, key: 'G major', scale: 'G A B C D E F#', extra: '',
    blurb: 'Down to the docks with a skip in the step. Watch the off-beats.',
    lead: 'lead', bass: 'walk', arp: 'stab', drums: ['hop', 'hop'], pad: false, base: 10,
    sections: {
      intro: { chords: ['G', 'D'], mel: '', drums: ['count', 'hopfill'], arp: 'none' },
      a: { chords: ['G', 'Em'], mel: 'B5 . D6 . . B5 . G5 . . A5 . B5 . . . | G5 . B5 . . G5 . E5 . . G5 . B5 . . .' },
      a2: { chords: ['C', 'D'], mel: 'E6 . . E6 . D6 . C6 . . . E6 . . C6 . | D6 . . D6 . A5 . F#5 . . A5 . D6 . . .', drums: ['hop', 'hopfill'] },
      b: { chords: ['Em', 'C'], mel: 'E6 . . . D6 . B5 . G5 . B5 . E5 . . . | E6 . . . C6 . G5 . E5 . G5 . C6 . . .', arp: 'eight' },
      b2: { chords: ['G', 'D'], mel: 'D6 . B5 . G5 . B5 . G6 . . . . . . . | F#6 . D6 . A5 . D6 . A6 . . . . . . .', arp: 'eight', drums: ['hop', 'hopfill'] },
      c: { chords: ['C', 'G'], mel: 'C6 . E6 . G6 . E6 . C6 . . . G5 . . . | B5 . D6 . G6 . D6 . B5 . . . G5 . . .', bass: 'bounce' },
      c2: { chords: ['Am', 'D'], mel: 'A5 . C6 . E6 . . C6 . . A5 . C6 . E6 . | D6 . . . F#6 . . . A6 . . F#6 . . D6 .', bass: 'bounce', drums: ['hop', 'hopfill'] },
      outro: { chords: ['G', 'G'], mel: 'G6 . D6 . B5 . D6 . G6 . . . D6 . . . | G6 . . . . . . . . . . . = . . .', drums: ['hop', 'end'], bass: 'long' },
    },
    order: ['intro', 'a', 'a2', 'a', 'a2', 'b', 'b2', 'c', 'c2', 'a', 'a2', 'b', 'b2', 'outro'],
  },
  {
    id: 'nightmail', title: 'Night Mail', bpm: 136, slow: 102, key: 'A minor', scale: 'A B C D E F G', extra: 'G#',
    blurb: 'Letters rushing north under the moon. Steady hands, quick thumbs.',
    lead: 'lead', bass: 'drive', arp: 'up', drums: ['drive', 'drive'], pad: true, base: 20,
    sections: {
      intro: { chords: ['Am', 'Am'], mel: '', drums: ['count', 'drivefill'], arp: 'none', pad: false },
      a: { chords: ['Am', 'F'], mel: 'A5 . . A5 C6 . A5 . E5 . . . A5 . C6 . | F5 . . A5 C6 . A5 . F5 . . . C6 . A5 .' },
      a2: { chords: ['C', 'G'], mel: 'G5 . . C6 E6 . C6 . G5 . . . E6 . C6 . | D6 . . B5 G5 . B5 . D6 . . . B5 . G5 .', drums: ['drive', 'drivefill'] },
      b: { chords: ['Dm', 'Am'], mel: 'D6 . F6 . A6 . F6 . D6 . . . F6 . D6 . | C6 . E6 . A6 . E6 . A5 . . . . . . .', arp: 'eight' },
      b2: { chords: ['F', 'E'], mel: 'A5 . C6 . F6 . C6 . A5 . C6 . F6 . . . | E6 . . . G#5 . B5 . E6 . . . . . . .', arp: 'eight', drums: ['drive', 'drivefill'] },
      c: { chords: ['F', 'G'], mel: 'C6 C6 . C6 . A5 C6 . F6 . . . C6 . . . | D6 D6 . D6 . B5 D6 . G6 . . . D6 . . .', bass: 'gallop' },
      c2: { chords: ['Em', 'Am'], mel: 'E6 E6 . E6 . B5 E6 . G6 . . . E6 . . . | E6 . C6 . A5 . C6 . E6 . A6 . . . . .', bass: 'gallop', drums: ['drive', 'drivefill'] },
      outro: { chords: ['Am', 'Am'], mel: 'A5 . C6 . E6 . A6 . E6 . C6 . A5 . . . | A5 . . . . . . . . . . . = . . .', drums: ['drive', 'end'], bass: 'long' },
    },
    order: ['intro', 'a', 'a2', 'b', 'b2', 'a', 'a2', 'c', 'c2', 'c', 'c2', 'b', 'b2', 'a', 'a2', 'outro'],
  },
  {
    id: 'storm', title: 'Storm Express', bpm: 160, slow: 120, key: 'E minor', scale: 'E F# G A B C D', extra: 'D#',
    blurb: 'Non-stop through the rain. For signal keepers who never blink.',
    lead: 'brass', bass: 'gallop', arp: 'fast', drums: ['rush', 'rush'], pad: true, base: 30,
    sections: {
      intro: { chords: ['Em', 'Em'], mel: '', drums: ['count', 'rushfill'], arp: 'none', pad: false },
      a: { chords: ['Em', 'C'], mel: 'E6 . B5 . E6 . G6 . F#6 . E6 . B5 . . . | E6 . C6 . E6 . G6 . F#6 . E6 . C6 . . .' },
      a2: { chords: ['D', 'Bm'], mel: 'D6 . A5 . D6 . F#6 . E6 . D6 . A5 . . . | F#6 . D6 . B5 . D6 . F#6 . B6 . . . . .', drums: ['rush', 'rushfill'] },
      b: { chords: ['G', 'D'], mel: 'G6 . . D6 . . B5 . G5 A5 B5 D6 G6 . . . | F#6 . . D6 . . A5 . F#5 A5 D6 F#6 A6 . . .', bass: 'drive' },
      b2: { chords: ['C', 'B'], mel: 'G6 . E6 . C6 . E6 . G6 . . E6 . . C6 . | F#6 . . . D#6 . . . B5 . D#6 . F#6 . B6 .', bass: 'drive', drums: ['rush', 'rushfill'] },
      c: { chords: ['Em', 'D'], mel: 'E6 E6 G6 . E6 . B5 . E6 E6 G6 . B6 . . . | D6 D6 F#6 . D6 . A5 . D6 D6 F#6 . A6 . . .' },
      c2: { chords: ['C', 'D'], mel: 'C6 C6 E6 . C6 . G5 . C6 . E6 . G6 . . . | D6 . F#6 . A6 . F#6 . D6 E6 F#6 A6 D6 . . .', drums: ['rush', 'rushfill'] },
      d: { chords: ['Am', 'Em'], mel: 'A5 . . . . . C6 . E6 . . . . . C6 . | B5 . . . . . E6 . G6 . . . . . . .', bass: 'long', arp: 'eight', drums: ['half', 'half'] },
      outro: { chords: ['Em', 'Em'], mel: 'E6 . G6 . B6 . G6 . E6 . B5 . E6 . . . | E6 . . . . . . . . . . . = . . .', drums: ['rush', 'end'], bass: 'long' },
    },
    order: ['intro', 'a', 'a2', 'b', 'b2', 'a', 'a2', 'c', 'c2', 'd', 'd', 'c', 'c2', 'b', 'b2', 'a', 'a2', 'outro'],
  },
];

// The tune behind the title screen and the menus: short, calm, and it loops.
export const TITLE_TUNE = {
  id: 'title', title: 'Signal Box', bpm: 100, key: 'C major', scale: 'C D E F G A B', extra: '',
  lead: 'flute', bass: 'two', arp: 'broken', drums: ['brush', 'brush'], pad: true, base: 50,
  sections: {
    a: { chords: ['C', 'F'], mel: 'G5 . . . E5 . . . G5 . . . C6 . . . | A5 . . . F5 . . . A5 . . . C6 . . .' },
    b: { chords: ['Am', 'G'], mel: 'E6 . . . C6 . . . A5 . . . C6 . . . | D6 . . . B5 . . . G5 . . . . . . .' },
  },
  order: ['a', 'b'],
};

export const LEVELS = ['easy', 'normal', 'hard'];
