// db/seed.js
const Database = require ? require : null; // handled by server.js
module.exports = function seedDatabase(db, queryOne, runInsert) {

  db.run(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      key_note TEXT,
      category TEXT,
      description TEXT,
      fret_position TEXT,
      tab_notes TEXT,
      intervals TEXT,
      tags TEXT,
      source TEXT,
      diagram_file TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS practice_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      list_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      notes TEXT,
      mastered INTEGER DEFAULT 0,
      added_at TEXT DEFAULT (datetime('now')),
      UNIQUE(list_id, item_id),
      FOREIGN KEY(list_id) REFERENCES practice_lists(id),
      FOREIGN KEY(item_id) REFERENCES items(id)
    )
  `);

  const count = queryOne('SELECT COUNT(*) as c FROM items').c;
  if (count > 0) return;

  console.log('Seeding database...');

  const SCALE_TYPES = [
    { category: 'Major',            description: 'The major (Ionian) scale — the most popular scale. Bright and happy sound used in countless styles.', intervals: 'W W H W W W H',   tags: 'major ionian bright happy diatonic' },
    { category: 'Natural Minor',    description: 'The natural minor (Aeolian) scale. Darker and more melancholic than major. Foundation of rock, metal, and classical.', intervals: 'W H W W H W W',   tags: 'minor natural aeolian dark diatonic' },
    { category: 'Harmonic Minor',   description: 'Natural minor with a raised 7th note. Creates an exotic, dramatic sound popular in classical and metal.', intervals: 'W H W W H A2 H',  tags: 'minor harmonic raised seventh exotic dramatic' },
    { category: 'Melodic Minor',    description: 'Raises the 6th and 7th ascending; reverts to natural minor descending. Jazz musicians often use the ascending form both ways.', intervals: 'W H W W W W H',   tags: 'minor melodic jazz ascending raised sixth seventh' },
    { category: 'Major Pentatonic', description: 'Major scale without the 4th and 7th. 5 notes, easy to play over major chords. Essential for country, rock, and pop.', intervals: 'W W A2 W A2',     tags: 'pentatonic major five notes country rock pop' },
    { category: 'Minor Pentatonic', description: 'Natural minor without the 2nd and 6th. The go-to scale for blues, rock, and metal soloing.', intervals: 'A2 W W A2 W',     tags: 'pentatonic minor five notes blues rock metal' },
    { category: 'Blues',            description: 'Minor pentatonic with an added flat 5th (blue note). 6 notes, essential for blues, rock, and R&B.', intervals: 'A2 W H H A2 W',   tags: 'blues flat fifth blue note pentatonic riff' },
  ];

  // Diagram filename key mapping (lowercase PDF key -> diagram key used in filename)
  const KEY_MAP = {
    'A': 'A', 'Bb': 'Bb', 'B': 'B', 'C': 'C', 'C#': 'Csharp', 'D': 'D',
    'Eb': 'Eb', 'E': 'E', 'F': 'F', 'F#': 'Fsharp', 'G': 'G', 'Ab': 'Ab',
  };
  // Natural/harmonic/melodic minor use lowercase keys in filenames
  const KEY_MAP_LOWER = {
    'A': 'a', 'Bb': 'asharp', 'B': 'b', 'C': 'c', 'C#': 'csharp', 'D': 'd',
    'Eb': 'eb', 'E': 'e', 'F': 'f', 'F#': 'fsharp', 'G': 'g', 'Ab': 'ab',
  };
  const SCALE_CATEGORY_DIAGRAM_PREFIX = {
    'Major':            ['Major', KEY_MAP],
    'Natural Minor':    ['Natural_Minor', KEY_MAP_LOWER],
    'Harmonic Minor':   ['Harmonic_Minor', KEY_MAP_LOWER],
    'Melodic Minor':    ['Melodic_Minor', KEY_MAP_LOWER],
    'Major Pentatonic': ['Major_Pentatonic', KEY_MAP],
    'Minor Pentatonic': ['Minor_Pentatonic', KEY_MAP],
    'Blues':            ['Blues', KEY_MAP],
  };

  const KEYS = [
    { note: 'A', display: 'A' }, { note: 'Bb', display: 'Bb/A#' }, { note: 'B', display: 'B' },
    { note: 'C', display: 'C' }, { note: 'C#', display: 'C#/Db' }, { note: 'D', display: 'D' },
    { note: 'Eb', display: 'Eb/D#' }, { note: 'E', display: 'E' }, { note: 'F', display: 'F' },
    { note: 'F#', display: 'F#/Gb' }, { note: 'G', display: 'G' }, { note: 'Ab', display: 'Ab/G#' },
  ];

  const FRETS = {
    'Major':            { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':1, G:null, Ab:3 },
    'Natural Minor':    { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
    'Harmonic Minor':   { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
    'Melodic Minor':    { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:2, Ab:3 },
    'Major Pentatonic': { A:4, Bb:5, B:6, C:7, 'C#':8, D:9, Eb:10, E:11, F:12, 'F#':null, G:null, Ab:3 },
    'Minor Pentatonic': { A:5, Bb:6, B:7, C:8, 'C#':9, D:10, Eb:11, E:12, F:null, 'F#':null, G:3, Ab:4 },
    'Blues':            { A:5, Bb:6, B:7, C:8, 'C#':9, D:10, Eb:11, E:12, F:null, 'F#':null, G:3, Ab:4 },
  };

  const insertItem = db.prepare(
    'INSERT INTO items (type,name,key_note,category,description,fret_position,intervals,tags,source,diagram_file) VALUES (?,?,?,?,?,?,?,?,?,?)'
  );

  for (const scale of SCALE_TYPES) {
    const [prefix, keyMap] = SCALE_CATEGORY_DIAGRAM_PREFIX[scale.category];
    for (const key of KEYS) {
      const fret = (FRETS[scale.category] || {})[key.note];
      const diagramKey = keyMap[key.note] || key.note;
      const diagramFile = `scale_${prefix}_${diagramKey}.jpg`;
      insertItem.run([
        'scale', `${key.display} ${scale.category}`, key.note,
        scale.category, scale.description,
        fret != null ? String(fret) : null,
        scale.intervals,
        scale.tags + ' ' + key.note.toLowerCase() + ' scale',
        'Guitar Scales Dictionary in TAB & Notation (DS Music)',
        diagramFile,
      ]);
    }
  }
  insertItem.free();

  // Chords — with diagram_file references
  const CHORDS = [
    // [type, name, key, category, description, fret, tab_notes, intervals, tags, source, diagram_file]
    ['chord','Dm7','D','Minor 7th','Minor seventh — ii chord in C major ii-V-I. Drop 2 voicing, 6th string root.','10','R b7 b3 5','1 b3 5 b7','dm7 minor seventh ii chord drop2 jazz c major ii-v-i','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret10_v1.jpg'],
    ['chord','Dm7','D','Minor 7th','Minor seventh with added 9th extension.','10','R b7 b3 5 9','1 b3 5 b7 9','dm7 dm9 minor ninth ii chord jazz extension','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret10_v2.jpg'],
    ['chord','Dm7','D','Minor 7th','Minor seventh, 5th string root position.','5','R b7 b3 5','1 b3 5 b7','dm7 minor seventh 5th string jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret5_v1.jpg'],
    ['chord','Dm7','D','Minor 7th','Minor seventh drop 3 voicing, fret 3.','3','b3 R b7 9','1 b3 5 b7','dm7 minor seventh drop3 jazz low','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret3_v1.jpg'],
    ['chord','Dm7','D','Minor 7th','Minor seventh high position, fret 12.','12','R b7 b3 5','1 b3 5 b7','dm7 minor seventh high position jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret12_v1.jpg'],
    ['chord','Dm7','D','Minor 7th','Minor seventh rootless voicing.','10','b7 b3 5','1 b3 5 b7','dm7 minor seventh rootless jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7_fret10_v3.jpg'],

    ['chord','G7','G','Dominant 7th','Dominant seventh — V chord in C major ii-V-I. Drop 2 voicing.','9','3 R b7 9','1 3 5 b7','g7 dominant seventh v chord drop2 jazz ii-v-i','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret9_v1.jpg'],
    ['chord','G7','G','Dominant 7th','Dominant seventh with 13th extension.','9','3 R b7 9 13','1 3 5 b7 13','g7 g13 dominant thirteenth jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret9_v2.jpg'],
    ['chord','G7','G','Dominant 7th','Dominant seventh, 5th string root.','5','R b7 5 3','1 3 5 b7','g7 dominant seventh 5th string jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret5_v1.jpg'],
    ['chord','G7','G','Dominant 7th','Dominant seventh drop 3 voicing, fret 3.','3','R b7 3 13','1 3 5 b7','g7 dominant seventh drop3 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret3_v1.jpg'],
    ['chord','G7','G','Dominant 7th','Dominant seventh fret 10 position.','10','R b7 5 3','1 3 5 b7','g7 dominant seventh position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret10_v1.jpg'],
    ['chord','G7','G','Dominant 7th','Dominant seventh rootless voicing.','9','3 b7 9','1 3 5 b7','g7 dominant seventh rootless jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7_fret9_v3.jpg'],

    ['chord','Cmaj7','C','Major 7th','Major seventh — I chord in C major ii-V-I. Drop 2, 6th string root.','8','R 7 3 5','1 3 5 7','cmaj7 major seventh i chord drop2 jazz tonic','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret8_v1.jpg'],
    ['chord','Cmaj7','C','Major 7th','Major seventh with added 6th.','8','R 7 3 6','1 3 5 6 7','cmaj7 cmaj6 major seventh sixth jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret8_v2.jpg'],
    ['chord','Cmaj7','C','Major 7th','Major seventh, 5th string root position.','3','R 5 7 3','1 3 5 7','cmaj7 major seventh 5th string jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret3_v1.jpg'],
    ['chord','Cmaj7','C','Major 7th','Major seventh rootless voicing with 9th.','2','3 R 9 7','1 3 5 7 9','cmaj7 cmaj9 major ninth rootless jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret2_v1.jpg'],
    ['chord','Cmaj7','C','Major 7th','Major seventh with 6th and 9th.','9','7 3 6 9','1 3 5 6 7 9','cmaj7 cmaj69 major jazz color voicing lush','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret9_v1.jpg'],
    ['chord','Cmaj7','C','Major 7th','Major seventh fret 10 position.','10','R 5 7 3','1 3 5 7','cmaj7 major seventh position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cmaj7_fret10_v1.jpg'],

    ['chord','A7b9','A','Dominant 7th b9','Dominant seventh flat nine — VI chord resolving to minor. Creates strong tension.','8','b9 b7 3 5','1 3 5 b7 b9','a7b9 dominant seventh flat nine vi chord jazz tension','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret8_v1.jpg'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 with added b13.','8','b9 b7 3 5','1 3 5 b7 b9 b13','a7b9 dominant altered b13 jazz vi chord','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret8_v2.jpg'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9, 5th string root position.','5','R b7 3 b13 b9','1 3 5 b7 b9 b13','a7b9 a7alt dominant altered jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret5_v1.jpg'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 rootless voicing fret 3.','3','3 b7 b9','1 3 b7 b9','a7b9 dominant rootless jazz altered','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret3_v1.jpg'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 fret 11 voicing.','11','b9 b7 3 b13 b9','1 3 b7 b9','a7b9 dominant altered jazz position 11','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret11_v1.jpg'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 fret 8 wide voicing.','8','b9 b7 5 3','1 3 5 b7 b9','a7b9 dominant altered jazz wide voicing','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_A7b9_fret8_v3.jpg'],

    ['chord','Dm7b5','D','Half-Diminished','Half-diminished (ø) — ii chord in minor ii-V-i. Also written Dø.','5','R b7 b5 b3','1 b3 b5 b7','dm7b5 half diminished minor ii chord jazz ø locrian','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret5_v1.jpg'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished with 11th extension.','5','R b7 b5 11','1 b3 b5 b7 11','dm7b5 half diminished eleventh jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret5_v2.jpg'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished fret 12 position.','12','R b5 b7 b3','1 b3 b5 b7','dm7b5 half diminished high jazz position 12','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret12_v1.jpg'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished fret 12 alternate.','12','R b5 b7','1 b3 b5 b7','dm7b5 half diminished jazz alternate','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret12_v2.jpg'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished fret 9 voicing.','9','b5 b7 b3 R','1 b3 b5 b7','dm7b5 half diminished jazz position 9','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret9_v1.jpg'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished fret 9 alternate voicing.','9','b5 b7','1 b3 b5 b7 11','dm7b5 half diminished jazz alternate position 9','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Dm7b5_fret9_v2.jpg'],

    ['chord','G7alt','G','Dominant 7th Altered','G7 altered — V chord in minor ii-V-i. Uses b9, #9, b13 for maximum tension.','4','5 b9 b7 3','1 3 b7 b9 #9 b13','g7alt g7 altered dominant minor v chord tension jazz b9 sharp9','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret4_v1.jpg'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered with b5, dense voicing.','5','5 b9 b5 b7','1 3 b5 b7 b9','g7alt g7 altered dominant jazz b5','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret5_v1.jpg'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 12 voicing.','12','5 3 b9 b7','1 3 b7 b9','g7alt g7 altered high jazz position 12','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret12_v1.jpg'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 12 alternate.','12','5 b9 b7','1 3 b7 b9','g7alt g7 altered jazz alternate','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret12_v2.jpg'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 9 voicing.','9','3 b9 5 b7','1 3 b7 b9','g7alt g7 altered jazz position 9','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret9_v1.jpg'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 9 alternate.','9','b9 b7 b5','1 3 b5 b7 b9','g7alt g7 altered jazz alternate position 9','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_G7alt_fret9_v2.jpg'],

    ['chord','Cm7','C','Minor 7th','C minor seventh — tonic i chord in C minor ii-V-i.','3','R b7 b3 5','1 b3 5 b7','cm7 c minor seventh tonic i chord minor ii-v-i jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret3_v1.jpg'],
    ['chord','Cm7','C','Minor 7th','Cm7 with 11th extension.','3','R 11 b7 b3','1 b3 5 b7 11','cm7 cm11 minor eleventh jazz lush','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret3_v2.jpg'],
    ['chord','Cm7','C','Minor 7th','Cm7 with added 9th.','8','R b7 b3 5 9','1 b3 5 b7 9','cm7 cm9 minor ninth jazz color','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret8_v1.jpg'],
    ['chord','Cm7','C','Minor 7th','Cm7 fret 8 alternate voicing.','8','R b7 b3 5 9','1 b3 5 b7 9','cm7 minor seventh jazz alternate fret 8','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret8_v2.jpg'],
    ['chord','Cm7','C','Minor 7th','Cm7 fret 10 position.','10','R b7 b3 5','1 b3 5 b7','cm7 minor seventh position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret10_v1.jpg'],
    ['chord','Cm7','C','Minor 7th','Cm7 fret 10 alternate.','10','R 11 b7 b3','1 b3 5 b7 11','cm7 cm11 minor eleventh position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm7_fret10_v2.jpg'],

    ['chord','Cm6','C','Minor 6th','C minor sixth — tonic resolution in minor ii-V-i. Slightly brighter than Cm7.','2','R 6 b3 5','1 b3 5 6','cm6 c minor sixth tonic jazz resolution','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret2_v1.jpg'],
    ['chord','Cm6','C','Minor 6th','Cm6 with 11th.','2','R 11 6','1 b3 5 6 11','cm6 cm11 minor sixth eleventh jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret2_v2.jpg'],
    ['chord','Cm6','C','Minor 6th','Cm6 fret 7 voicing.','7','6 R b3 5 9','1 b3 5 6 9','cm6 cm69 minor sixth ninth jazz color','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret7_v1.jpg'],
    ['chord','Cm6','C','Minor 6th','Cm6 fret 7 alternate voicing.','7','6 R b3 5 9','1 b3 5 6 9','cm6 minor sixth jazz alternate fret 7','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret7_v2.jpg'],
    ['chord','Cm6','C','Minor 6th','Cm6 fret 10 position.','10','R 6 b3 5','1 b3 5 6','cm6 minor sixth position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret10_v1.jpg'],
    ['chord','Cm6','C','Minor 6th','Cm6 fret 10 alternate.','10','R 11 6 b3','1 b3 5 6 11','cm6 cm11 minor sixth eleventh position 10 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)','chord_Cm6_fret10_v2.jpg'],
  ];

  const insertChord = db.prepare(
    'INSERT INTO items (type,name,key_note,category,description,fret_position,tab_notes,intervals,tags,source,diagram_file) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
  );
  for (const c of CHORDS) insertChord.run(c);
  insertChord.free();

  const total = queryOne('SELECT COUNT(*) as c FROM items').c;
  console.log(`Seeded ${total} items`);
};
