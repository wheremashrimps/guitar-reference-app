// db/seed.js — run once to populate the SQLite database
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'guitar.db');

// Ensure data directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('scale','chord')),
    name TEXT NOT NULL,
    key_note TEXT,
    category TEXT,
    description TEXT,
    fret_position TEXT,
    tab_notes TEXT,
    intervals TEXT,
    tags TEXT,
    source TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
    name, key_note, category, description, intervals, tags,
    content=items, content_rowid=id
  );

  CREATE TABLE IF NOT EXISTS practice_lists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS list_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id INTEGER NOT NULL REFERENCES practice_lists(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    notes TEXT,
    mastered INTEGER DEFAULT 0,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(list_id, item_id)
  );

  CREATE TRIGGER IF NOT EXISTS items_ai AFTER INSERT ON items BEGIN
    INSERT INTO items_fts(rowid, name, key_note, category, description, intervals, tags)
    VALUES (new.id, new.name, new.key_note, new.category, new.description, new.intervals, new.tags);
  END;

  CREATE TRIGGER IF NOT EXISTS items_ad AFTER DELETE ON items BEGIN
    INSERT INTO items_fts(items_fts, rowid, name, key_note, category, description, intervals, tags)
    VALUES ('delete', old.id, old.name, old.key_note, old.category, old.description, old.intervals, old.tags);
  END;

  CREATE TRIGGER IF NOT EXISTS items_au AFTER UPDATE ON items BEGIN
    INSERT INTO items_fts(items_fts, rowid, name, key_note, category, description, intervals, tags)
    VALUES ('delete', old.id, old.name, old.key_note, old.category, old.description, old.intervals, old.tags);
    INSERT INTO items_fts(rowid, name, key_note, category, description, intervals, tags)
    VALUES (new.id, new.name, new.key_note, new.category, new.description, new.intervals, new.tags);
  END;
`);

// ─── SCALES ─────────────────────────────────────────────────────────────────

const SCALE_TYPES = [
  {
    category: 'Major',
    description: 'The major (Ionian) scale — the most popular scale. 7 notes, bright and happy sound.',
    intervals: 'W W H W W W H',
    tags: 'major ionian bright happy diatonic',
  },
  {
    category: 'Natural Minor',
    description: 'The natural minor (Aeolian) scale. 7 notes, darker and more melancholic than major.',
    intervals: 'W H W W H W W',
    tags: 'minor natural aeolian dark melancholic diatonic',
  },
  {
    category: 'Harmonic Minor',
    description: 'Natural minor with a raised 7th note (both ascending and descending). Creates an exotic, dramatic sound.',
    intervals: 'W H W W H A2 H',
    tags: 'minor harmonic raised seventh exotic dramatic classical',
  },
  {
    category: 'Melodic Minor',
    description: 'Raises the 6th and 7th on the way up; reverts to natural minor descending. Jazz musicians often use the ascending form in both directions.',
    intervals: 'W H W W W W H (asc) / W W H W W H W (desc)',
    tags: 'minor melodic jazz ascending descending raised sixth seventh',
  },
  {
    category: 'Major Pentatonic',
    description: 'Major scale without the 4th and 7th. 5 notes, easy to use over major chord progressions. Great for country, rock, and pop.',
    intervals: 'W W A2 W A2',
    tags: 'pentatonic major five notes country rock pop bright',
  },
  {
    category: 'Minor Pentatonic',
    description: 'Natural minor scale without the 2nd and 6th. 5 notes, the go-to for blues, rock, and metal soloing.',
    intervals: 'A2 W W A2 W',
    tags: 'pentatonic minor five notes blues rock metal soloing',
  },
  {
    category: 'Blues',
    description: 'Minor pentatonic with an added flat 5th (blue note). 6 notes, essential for blues, rock and R&B.',
    intervals: 'A2 W H H A2 W',
    tags: 'blues flat fifth blue note minor pentatonic riff',
  },
];

const KEYS = [
  { note: 'A',  displayName: 'A'  },
  { note: 'Bb', displayName: 'Bb/A#' },
  { note: 'B',  displayName: 'B'  },
  { note: 'C',  displayName: 'C'  },
  { note: 'C#', displayName: 'C#/Db' },
  { note: 'D',  displayName: 'D'  },
  { note: 'Eb', displayName: 'Eb/D#' },
  { note: 'E',  displayName: 'E'  },
  { note: 'F',  displayName: 'F'  },
  { note: 'F#', displayName: 'F#/Gb' },
  { note: 'G',  displayName: 'G'  },
  { note: 'Ab', displayName: 'Ab/G#' },
];

// Tab positions extracted from the DS Music PDF
// Format: { key: fretNumber } — the starting fret for the scale shape
const SCALE_FRET_POSITIONS = {
  'Major': { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':1, G:null, Ab:3 },
  'Natural Minor': { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
  'Harmonic Minor': { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
  'Melodic Minor':  { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
  'Major Pentatonic': { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:null, Ab:3 },
  'Minor Pentatonic': { A:5, Bb:6, B:7, C:8, 'C#':9, D:10, Eb:11, E:12, F:null, 'F#':null, G:3, Ab:4 },
  'Blues':            { A:5, Bb:6, B:7, C:8, 'C#':9, D:10, Eb:11, E:12, F:null, 'F#':null, G:3, Ab:4 },
};

const insertItem = db.prepare(`
  INSERT INTO items (type, name, key_note, category, description, fret_position, tab_notes, intervals, tags, source)
  VALUES (@type, @name, @key_note, @category, @description, @fret_position, @tab_notes, @intervals, @tags, @source)
`);

// Insert scales
let scaleCount = 0;
for (const scale of SCALE_TYPES) {
  for (const key of KEYS) {
    const fret = (SCALE_FRET_POSITIONS[scale.category] || {})[key.note];
    insertItem.run({
      type: 'scale',
      name: `${key.displayName} ${scale.category}`,
      key_note: key.note,
      category: scale.category,
      description: scale.description,
      fret_position: fret != null ? String(fret) : null,
      tab_notes: null,
      intervals: scale.intervals,
      tags: scale.tags + ' ' + key.note.toLowerCase() + ' scale',
      source: 'Guitar Scales Dictionary in TAB & Notation (DS Music)',
    });
    scaleCount++;
  }
}
console.log(`Inserted ${scaleCount} scales`);

// ─── CHORDS ─────────────────────────────────────────────────────────────────

const CHORDS = [
  // ── Major ii-V-I-VI (from Matt Warnock Guitar PDF) ──
  // Dm7 voicings
  { name:'Dm7', key_note:'D', category:'Minor 7th', description:'Minor seventh chord. Used as the ii chord in C major ii-V-I progressions. Drop 2 voicing.', fret_position:'10', tab_notes:'R,b7,b3,5 on strings 6-5-4-3', intervals:'1 b3 5 b7', tags:'dm7 minor seventh ii chord drop2 jazz c major ii-v-i', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7', key_note:'D', category:'Minor 7th', description:'Minor seventh with added 9th. Drop 2 voicing with extension.', fret_position:'10', tab_notes:'R,b7,b3,5,9 on strings 6-5-4-3-1', intervals:'1 b3 5 b7 9', tags:'dm7 dm9 minor seventh ninth ii chord drop2 jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7', key_note:'D', category:'Minor 7th', description:'Minor seventh chord, 5th string root position.', fret_position:'5', tab_notes:'R,b7,b3,5 on strings 5-4-3-2', intervals:'1 b3 5 b7', tags:'dm7 minor seventh ii chord jazz 5th string root', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7', key_note:'D', category:'Minor 7th', description:'Minor seventh chord, drop 3 voicing.', fret_position:'3', tab_notes:'b3,R,b7,9 on strings 5-4-3-2', intervals:'1 b3 5 b7', tags:'dm7 minor seventh drop3 jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7', key_note:'D', category:'Minor 7th', description:'Minor seventh chord, higher position.', fret_position:'12', tab_notes:'R voicing fret 12', intervals:'1 b3 5 b7', tags:'dm7 minor seventh high position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // G7 voicings
  { name:'G7', key_note:'G', category:'Dominant 7th', description:'Dominant seventh chord. The V chord in C major ii-V-I. Drop 2 voicing.', fret_position:'9', tab_notes:'3,R,b7,9 on strings 6-5-4-3', intervals:'1 3 5 b7', tags:'g7 dominant seventh v chord ii-v-i drop2 jazz c major', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7', key_note:'G', category:'Dominant 7th', description:'Dominant seventh with 13th extension.', fret_position:'9', tab_notes:'3,R,b7,9,13 on strings 6-5-4-3-1', intervals:'1 3 5 b7 13', tags:'g7 g13 dominant seventh thirteenth v chord jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7', key_note:'G', category:'Dominant 7th', description:'Dominant seventh chord, 5th string root.', fret_position:'5', tab_notes:'R,b7,5,3 on strings 5-4-3-2', intervals:'1 3 5 b7', tags:'g7 dominant seventh jazz 5th string root', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7', key_note:'G', category:'Dominant 7th', description:'Dominant seventh chord, 6th string root high position.', fret_position:'3', tab_notes:'R,b7,3,13 on strings 6-5-4-3', intervals:'1 3 5 b7', tags:'g7 dominant seventh high position jazz drop3', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7', key_note:'G', category:'Dominant 7th', description:'Dominant seventh chord, 10th position.', fret_position:'10', tab_notes:'R,b7 voicing fret 10', intervals:'1 3 5 b7', tags:'g7 dominant seventh position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // Cmaj7 voicings
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh chord. The I chord in C major ii-V-I. Drop 2 voicing.', fret_position:'8', tab_notes:'R,7,3,5 on strings 6-5-4-3', intervals:'1 3 5 7', tags:'cmaj7 major seventh i chord ii-v-i drop2 jazz tonic', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh with added 6th (Cmaj6/9 shape).', fret_position:'8', tab_notes:'R,7,3,6 on strings 6-5-4-3', intervals:'1 3 5 6 7', tags:'cmaj7 cmaj6 major seventh sixth i chord jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh, 5th string root position.', fret_position:'3', tab_notes:'R,5,7,3 on strings 5-4-3-2', intervals:'1 3 5 7', tags:'cmaj7 major seventh jazz 5th string root', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh rootless voicing with 9th.', fret_position:'2', tab_notes:'3,R,9,7 on strings 6-5-4-3', intervals:'1 3 5 7 9', tags:'cmaj7 cmaj9 major seventh ninth rootless jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh high position.', fret_position:'9', tab_notes:'7,3,6,9 voicing', intervals:'1 3 5 7', tags:'cmaj7 major seventh high position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cmaj7', key_note:'C', category:'Major 7th', description:'Major seventh, 10th position root on B string.', fret_position:'10', tab_notes:'R voicing fret 10', intervals:'1 3 5 7', tags:'cmaj7 major seventh position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // A7b9 voicings (VI chord)
  { name:'A7b9', key_note:'A', category:'Dominant 7th b9', description:'Dominant seventh flat nine. The VI chord turning to minor ii-V. Creates tension resolving to Dm.', fret_position:'8', tab_notes:'b9,b7,3,5 on strings 6-5-4-3', intervals:'1 3 5 b7 b9', tags:'a7b9 dominant seventh flat nine vi chord jazz tension resolution', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'A7b9', key_note:'A', category:'Dominant 7th b9', description:'A7b9 with added b13, rich altered voicing.', fret_position:'5', tab_notes:'R,b7,3,b13,b9 on strings 6-5-4-3-2', intervals:'1 3 5 b7 b9 b13', tags:'a7b9 a7b13 dominant altered jazz vi chord', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'A7b9', key_note:'A', category:'Dominant 7th b9', description:'A7b9 rootless voicing.', fret_position:'3', tab_notes:'3,b7,b9 rootless voicing', intervals:'1 3 5 b7 b9', tags:'a7b9 dominant altered rootless jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // ── Minor ii-V-i chords ──
  // Dm7b5 voicings
  { name:'Dm7b5', key_note:'D', category:'Half-Diminished', description:'Half-diminished chord (m7b5). The ii chord in minor ii-V-i progressions. Also written as Dø.', fret_position:'5', tab_notes:'R,b7,b5,b3 on strings 6-5-4-3', intervals:'1 b3 b5 b7', tags:'dm7b5 half diminished minor ii chord minor ii-v-i jazz ø', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7b5', key_note:'D', category:'Half-Diminished', description:'Half-diminished with 11th extension.', fret_position:'5', tab_notes:'R,b7,b5,11 voicing', intervals:'1 b3 b5 b7 11', tags:'dm7b5 half diminished eleventh jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7b5', key_note:'D', category:'Half-Diminished', description:'Half-diminished chord, higher fret position.', fret_position:'12', tab_notes:'R,b5,b7,b3 voicing fret 12', intervals:'1 b3 b5 b7', tags:'dm7b5 half diminished high position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Dm7b5', key_note:'D', category:'Half-Diminished', description:'Half-diminished, 9th fret position.', fret_position:'9', tab_notes:'b5,b7,b3,R voicing', intervals:'1 b3 b5 b7', tags:'dm7b5 half diminished jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // G7alt voicings
  { name:'G7alt', key_note:'G', category:'Dominant 7th Altered', description:'G7 altered chord. Dominant with b9, #9, b13 — used as the V chord in minor ii-V-i. Maximum tension.', fret_position:'4', tab_notes:'5,b9,b7,3 on strings 6-5-4-3', intervals:'1 3 b7 b9 #9 b13', tags:'g7alt g7 altered dominant fifth altered b9 #9 b13 v chord minor jazz tension', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7alt', key_note:'G', category:'Dominant 7th Altered', description:'G7 altered with b9 b5 b7 voicing.', fret_position:'5', tab_notes:'5,b9,b5,b7 voicing', intervals:'1 3 b5 b7 b9', tags:'g7alt g7 altered dominant jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7alt', key_note:'G', category:'Dominant 7th Altered', description:'G7 altered higher voicing.', fret_position:'12', tab_notes:'5,3,b9,b7 voicing fret 12', intervals:'1 3 b7 b9', tags:'g7alt g7 altered dominant jazz high position', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'G7alt', key_note:'G', category:'Dominant 7th Altered', description:'G7 altered, 9th fret.', fret_position:'9', tab_notes:'3,b9,5,b7 voicing', intervals:'1 3 b7 b9', tags:'g7alt g7 altered dominant jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // Cm7 voicings
  { name:'Cm7', key_note:'C', category:'Minor 7th', description:'C minor seventh. The tonic i chord in minor ii-V-i progressions (C minor context).', fret_position:'3', tab_notes:'R,b7,b3,5 on strings 6-5-4-3', intervals:'1 b3 5 b7', tags:'cm7 c minor seventh tonic i chord minor ii-v-i jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm7', key_note:'C', category:'Minor 7th', description:'Cm7 with 11th extension.', fret_position:'3', tab_notes:'R,11,b7,b3 on strings 6-5-4-3', intervals:'1 b3 5 b7 11', tags:'cm7 cm11 c minor seventh eleventh jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm7', key_note:'C', category:'Minor 7th', description:'Cm7 with added 9th.', fret_position:'8', tab_notes:'R,b7,b3,5,9 voicing', intervals:'1 b3 5 b7 9', tags:'cm7 cm9 c minor seventh ninth jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm7', key_note:'C', category:'Minor 7th', description:'Cm7 higher position.', fret_position:'10', tab_notes:'R voicing fret 10', intervals:'1 b3 5 b7', tags:'cm7 c minor seventh high position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },

  // Cm6 voicings
  { name:'Cm6', key_note:'C', category:'Minor 6th', description:'C minor sixth. Alternate resolution chord for minor ii-V-i. Slightly brighter than Cm7.', fret_position:'2', tab_notes:'R,6,b3,5 on strings 6-5-4-3', intervals:'1 b3 5 6', tags:'cm6 c minor sixth jazz tonic resolution minor', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm6', key_note:'C', category:'Minor 6th', description:'Cm6 with 11th, rich voicing.', fret_position:'2', tab_notes:'R,11,6 voicing', intervals:'1 b3 5 6 11', tags:'cm6 cm11 c minor sixth jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm6', key_note:'C', category:'Minor 6th', description:'Cm6 higher position.', fret_position:'10', tab_notes:'R,6 voicing fret 10', intervals:'1 b3 5 6', tags:'cm6 c minor sixth high position jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
  { name:'Cm6', key_note:'C', category:'Minor 6th', description:'Cm6 with 9th, rich color.', fret_position:'7', tab_notes:'6,R,b3,5,9 voicing', intervals:'1 b3 5 6 9', tags:'cm6 cm69 c minor sixth ninth jazz', source:'Jazz Guitar Chord Charts (Matt Warnock Guitar)' },
];

let chordCount = 0;
for (const chord of CHORDS) {
  insertItem.run({ ...chord, type: 'chord' });
  chordCount++;
}
console.log(`Inserted ${chordCount} chords`);
console.log('Database seed complete.');

db.close();
