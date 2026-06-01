// server.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'guitar.db');

let db; // sql.js Database instance

// ── Persist helpers ───────────────────────────────────────────────────────────
function saveDB() {
  try {
    const data = db.export();
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) {
    console.error('Save error:', e.message);
  }
}

function runAll(sql, ...params) {
  db.run(sql, params.length ? params : undefined);
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || null;
}

function runInsert(sql, params = []) {
  db.run(sql, params);
  const result = db.exec('SELECT last_insert_rowid() as id');
  return result[0].values[0][0];
}

// ── Seed data ─────────────────────────────────────────────────────────────────
function seedDatabase() {
  const seedFn = require('./db/seed.js');
  seedFn(db, queryOne, runInsert);
}
function _oldSeedDatabase_unused() { // eslint-disable-line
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
    { category: 'Major', description: 'The major (Ionian) scale — the most popular scale. Bright and happy sound used in countless styles.', intervals: 'W W H W W W H', tags: 'major ionian bright happy diatonic' },
    { category: 'Natural Minor', description: 'The natural minor (Aeolian) scale. Darker and more melancholic than major. Foundation of rock, metal, and classical.', intervals: 'W H W W H W W', tags: 'minor natural aeolian dark melancholic diatonic' },
    { category: 'Harmonic Minor', description: 'Natural minor with a raised 7th note. Creates an exotic, dramatic sound popular in classical and metal.', intervals: 'W H W W H A2 H', tags: 'minor harmonic raised seventh exotic dramatic classical' },
    { category: 'Melodic Minor', description: 'Raises the 6th and 7th ascending; reverts to natural minor descending. Jazz musicians often use the ascending form both ways.', intervals: 'W H W W W W H (asc)', tags: 'minor melodic jazz ascending descending raised sixth seventh' },
    { category: 'Major Pentatonic', description: 'Major scale without the 4th and 7th. 5 notes, easy to play over major chords. Essential for country, rock, and pop.', intervals: 'W W A2 W A2', tags: 'pentatonic major five notes country rock pop bright' },
    { category: 'Minor Pentatonic', description: 'Natural minor without the 2nd and 6th. The go-to scale for blues, rock, and metal soloing.', intervals: 'A2 W W A2 W', tags: 'pentatonic minor five notes blues rock metal soloing' },
    { category: 'Blues', description: 'Minor pentatonic with an added flat 5th (blue note). 6 notes, essential for blues, rock, and R&B.', intervals: 'A2 W H H A2 W', tags: 'blues flat fifth blue note pentatonic riff rock' },
  ];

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
    'INSERT INTO items (type,name,key_note,category,description,fret_position,intervals,tags,source) VALUES (?,?,?,?,?,?,?,?,?)'
  );

  for (const scale of SCALE_TYPES) {
    for (const key of KEYS) {
      const fret = (FRETS[scale.category] || {})[key.note];
      insertItem.run([
        'scale', `${key.display} ${scale.category}`, key.note,
        scale.category, scale.description,
        fret != null ? String(fret) : null,
        scale.intervals,
        scale.tags + ' ' + key.note.toLowerCase() + ' scale',
        'Guitar Scales Dictionary in TAB & Notation (DS Music)',
      ]);
    }
  }
  insertItem.free();

  const CHORDS = [
    // Major ii-V-I-VI
    ['chord','Dm7','D','Minor 7th','Minor seventh — the ii chord in C major ii-V-I. Drop 2 voicing.','10','R b7 b3 5','1 b3 5 b7','dm7 minor seventh ii chord drop2 jazz c major ii-v-i','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7','D','Minor 7th','Minor seventh with added 9th extension.','10','R b7 b3 5 9','1 b3 5 b7 9','dm7 dm9 minor seventh ninth ii chord jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7','D','Minor 7th','Minor seventh, 5th string root position.','5','R b7 b3 5','1 b3 5 b7','dm7 minor seventh ii chord jazz 5th string','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7','D','Minor 7th','Minor seventh drop 3 voicing, lower fret.','3','b3 R b7 9','1 b3 5 b7','dm7 minor seventh drop3 jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7','D','Minor 7th','Minor seventh high position, fret 12.','12','R b7 b3 5','1 b3 5 b7','dm7 minor seventh high jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','G7','G','Dominant 7th','Dominant seventh — the V chord in C major ii-V-I. Drop 2 voicing.','9','3 R b7 9','1 3 5 b7','g7 dominant seventh v chord drop2 jazz ii-v-i','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7','G','Dominant 7th','Dominant seventh with 13th extension.','9','3 R b7 9 13','1 3 5 b7 13','g7 g13 dominant thirteenth jazz extension','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7','G','Dominant 7th','Dominant seventh, 5th string root position.','5','R b7 5 3','1 3 5 b7','g7 dominant seventh 5th string jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7','G','Dominant 7th','Dominant seventh, 6th string drop 3 voicing.','3','R b7 3 13','1 3 5 b7','g7 dominant seventh drop3 jazz low','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7','G','Dominant 7th','Dominant seventh, 10th fret position.','10','R b7 5 3','1 3 5 b7','g7 dominant seventh jazz position 10','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','Cmaj7','C','Major 7th','Major seventh — the I chord in C major ii-V-I. Drop 2 voicing.','8','R 7 3 5','1 3 5 7','cmaj7 major seventh i chord drop2 jazz tonic','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cmaj7','C','Major 7th','Major seventh with added 6th.','8','R 7 3 6','1 3 5 6 7','cmaj7 cmaj6 major seventh sixth jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cmaj7','C','Major 7th','Major seventh, 5th string root.','3','R 5 7 3','1 3 5 7','cmaj7 major seventh 5th string jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cmaj7','C','Major 7th','Major seventh rootless voicing with 9th.','2','3 R 9 7','1 3 5 7 9','cmaj7 cmaj9 major ninth rootless jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cmaj7','C','Major 7th','Major seventh with 6th and 9th, rich jazz voicing.','9','7 3 6 9','1 3 5 6 7 9','cmaj7 cmaj69 major jazz color voicing','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cmaj7','C','Major 7th','Major seventh, 10th fret position.','10','R 5 7 3','1 3 5 7','cmaj7 major seventh position 10','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','A7b9','A','Dominant 7th b9','Dominant seventh flat nine — the VI chord turning to minor. Creates tension resolving to Dm.','8','b9 b7 3 5','1 3 5 b7 b9','a7b9 dominant seventh flat nine vi chord jazz tension','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 with added b13, rich altered voicing.','5','R b7 3 b13 b9','1 3 5 b7 b9 b13','a7b9 a7alt dominant altered jazz b13','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','A7b9','A','Dominant 7th b9','A7b9 rootless voicing, fret 3.','3','3 b7 b9','1 3 b7 b9','a7b9 dominant rootless jazz altered','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    // Minor ii-V-i
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished (ø). The ii chord in minor ii-V-i. Also written Dø.','5','R b7 b5 b3','1 b3 b5 b7','dm7b5 half diminished minor ii chord jazz ø locrian','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished with 11th extension.','5','R b7 b5 11','1 b3 b5 b7 11','dm7b5 half diminished eleventh jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished, fret 12 position.','12','R b5 b7 b3','1 b3 b5 b7','dm7b5 half diminished high jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Dm7b5','D','Half-Diminished','Half-diminished, fret 9 position.','9','b5 b7 b3 R','1 b3 b5 b7','dm7b5 half diminished jazz position','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','G7alt','G','Dominant 7th Altered','G7 altered — V chord in minor ii-V-i. Uses b9, #9, b13 for maximum tension.','4','5 b9 b7 3','1 3 b7 b9 #9 b13','g7alt g7 altered dominant minor v chord b9 sharp9 b13 jazz tension','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered with b9 b5 b7, dense voicing.','5','5 b9 b5 b7','1 3 b5 b7 b9','g7alt g7 altered dominant jazz dark','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 12 voicing.','12','5 3 b9 b7','1 3 b7 b9','g7alt g7 altered high jazz position','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','G7alt','G','Dominant 7th Altered','G7 altered fret 9 voicing.','9','3 b9 5 b7','1 3 b7 b9','g7alt g7 altered jazz position 9','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','Cm7','C','Minor 7th','C minor seventh — tonic i chord in C minor ii-V-i.','3','R b7 b3 5','1 b3 5 b7','cm7 c minor seventh tonic i chord minor ii-v-i jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm7','C','Minor 7th','Cm7 with 11th extension.','3','R 11 b7 b3','1 b3 5 b7 11','cm7 cm11 minor seventh eleventh jazz lush','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm7','C','Minor 7th','Cm7 with added 9th.','8','R b7 b3 5 9','1 b3 5 b7 9','cm7 cm9 minor seventh ninth jazz color','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm7','C','Minor 7th','Cm7, fret 10 position.','10','R b7 b3 5','1 b3 5 b7','cm7 minor seventh jazz position 10','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],

    ['chord','Cm6','C','Minor 6th','C minor sixth — alternate tonic resolution in minor ii-V-i. Slightly brighter than Cm7.','2','R 6 b3 5','1 b3 5 6','cm6 c minor sixth tonic jazz resolution','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm6','C','Minor 6th','Cm6 with 11th, rich color chord.','2','R 11 6','1 b3 5 6 11','cm6 cm11 minor sixth eleventh jazz','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm6','C','Minor 6th','Cm6, fret 10 position.','10','R 6 b3 5','1 b3 5 6','cm6 minor sixth jazz position 10','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
    ['chord','Cm6','C','Minor 6th','Cm6/9 — minor sixth with 9th, very colorful.','7','6 R b3 5 9','1 b3 5 6 9','cm6 cm69 minor sixth ninth jazz color voicing','Jazz Guitar Chord Charts (Matt Warnock Guitar)'],
  ];

  const insertChord = db.prepare(
    'INSERT INTO items (type,name,key_note,category,description,fret_position,tab_notes,intervals,tags,source) VALUES (?,?,?,?,?,?,?,?,?,?)'
  );
  for (const c of CHORDS) insertChord.run(c);
  insertChord.free();

  saveDB();
  const total = queryOne('SELECT COUNT(*) as c FROM items').c;
  console.log(`Seeded ${total} items`);
}

// ── Startup ────────────────────────────────────────────────────────────────────
async function start() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('Loaded existing database');
  } else {
    db = new SQL.Database();
    seedDatabase();
  }

  // Auto-save every 30 seconds
  setInterval(saveDB, 30000);

  app.use(express.json());
  app.get("/admin/reset-db",(req,res)=>{try{db.run("DROP TABLE IF EXISTS list_items");db.run("DROP TABLE IF EXISTS practice_lists");db.run("DROP TABLE IF EXISTS items");require("./db/seed.js")(db,queryOne,runInsert);saveDB();res.json({ok:true,items:queryOne("SELECT COUNT(*) as c FROM items").c})}catch(e){res.status(500).json({error:e.message})}});
app.use(express.static(path.join(__dirname, 'public')));

  // ── Search ──────────────────────────────────────────────────────────────────
  app.get('/api/search', (req, res) => {
    const { q = '', type, category, key } = req.query;
    try {
      const conditions = ['1=1'];
      const params = [];
      if (type)     { conditions.push('type = ?');     params.push(type); }
      if (category) { conditions.push('category = ?'); params.push(category); }
      if (key)      { conditions.push('key_note = ?'); params.push(key); }

      if (q.trim()) {
        const qLower = q.trim().toLowerCase();
        conditions.push("(lower(name) LIKE ? OR lower(category) LIKE ? OR lower(description) LIKE ? OR lower(tags) LIKE ? OR lower(key_note) LIKE ? OR lower(intervals) LIKE ?)");
        const like = `%${qLower}%`;
        params.push(like, like, like, like, like, like);
      }

      const sql = `SELECT * FROM items WHERE ${conditions.join(' AND ')} ORDER BY type, category, key_note LIMIT 200`;
      const rows = queryAll(sql, params);
      res.json({ results: rows, total: rows.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── Item ─────────────────────────────────────────────────────────────────────
  app.get('/api/items/:id', (req, res) => {
    const item = queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  });

  // ── Meta ─────────────────────────────────────────────────────────────────────
  app.get('/api/meta', (req, res) => {
    const categories = queryAll('SELECT DISTINCT category, type FROM items ORDER BY type, category');
    const keys = queryAll('SELECT DISTINCT key_note FROM items WHERE key_note IS NOT NULL ORDER BY key_note');
    res.json({ categories, keys: keys.map(r => r.key_note) });
  });

  // ── Practice Lists ────────────────────────────────────────────────────────────
  app.get('/api/lists', (req, res) => {
    const lists = queryAll(`
      SELECT l.id, l.name, l.description, l.created_at, l.updated_at,
        COUNT(li.id) as item_count,
        SUM(CASE WHEN li.mastered=1 THEN 1 ELSE 0 END) as mastered_count
      FROM practice_lists l
      LEFT JOIN list_items li ON li.list_id = l.id
      GROUP BY l.id ORDER BY l.updated_at DESC
    `);
    res.json(lists);
  });

  app.post('/api/lists', (req, res) => {
    const { name, description } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Name required' });
    const id = runInsert('INSERT INTO practice_lists (name, description) VALUES (?, ?)', [name.trim(), description || '']);
    saveDB();
    res.json({ id, name: name.trim(), description: description || '', item_count: 0, mastered_count: 0 });
  });

  app.put('/api/lists/:id', (req, res) => {
    const { name, description } = req.body;
    db.run('UPDATE practice_lists SET name=?, description=?, updated_at=datetime("now") WHERE id=?', [name, description, req.params.id]);
    saveDB();
    res.json({ ok: true });
  });

  app.delete('/api/lists/:id', (req, res) => {
    db.run('DELETE FROM list_items WHERE list_id=?', [req.params.id]);
    db.run('DELETE FROM practice_lists WHERE id=?', [req.params.id]);
    saveDB();
    res.json({ ok: true });
  });

  app.get('/api/lists/:id/items', (req, res) => {
    const items = queryAll(`
      SELECT i.*, li.notes as list_notes, li.mastered, li.added_at, li.id as list_item_id
      FROM list_items li JOIN items i ON i.id = li.item_id
      WHERE li.list_id = ? ORDER BY li.added_at
    `, [req.params.id]);
    res.json(items);
  });

  app.post('/api/lists/:id/items', (req, res) => {
    const { item_id, notes } = req.body;
    try {
      const existing = queryOne('SELECT id FROM list_items WHERE list_id=? AND item_id=?', [req.params.id, item_id]);
      if (existing) return res.status(409).json({ error: 'Already in list' });
      const id = runInsert('INSERT INTO list_items (list_id, item_id, notes) VALUES (?, ?, ?)', [req.params.id, item_id, notes || '']);
      db.run('UPDATE practice_lists SET updated_at=datetime("now") WHERE id=?', [req.params.id]);
      saveDB();
      res.json({ id });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.patch('/api/lists/:listId/items/:itemId', (req, res) => {
    const { mastered, notes } = req.body;
    if (mastered !== undefined) db.run('UPDATE list_items SET mastered=? WHERE id=?', [mastered ? 1 : 0, req.params.itemId]);
    if (notes !== undefined) db.run('UPDATE list_items SET notes=? WHERE id=?', [notes, req.params.itemId]);
    saveDB();
    res.json({ ok: true });
  });

  app.delete('/api/lists/:listId/items/:itemId', (req, res) => {
    db.run('DELETE FROM list_items WHERE id=?', [req.params.itemId]);
    saveDB();
    res.json({ ok: true });
  });

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  app.listen(PORT, () => {
    console.log(`🎸 Guitar Reference running on http://localhost:${PORT}`);
  });
}

start().catch(console.error);
