// The khata on disk: one JSON file (data/khata.json), written atomically. Every entry keeps what was said and
// is never overwritten: an undo marks it removed, a correction is logged.

"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "..", "data");
const FILE = path.join(DATA_DIR, "khata.json");

// A first-day shop, so the app is usable the moment it starts. The trader adds his own parties by voice.
function seed() {
  return {
    shop: "Gupta Traders",
    parties: [
      { id: "p1", name: "Sharma ji", aliases: [] },
      { id: "p2", name: "Verma ji", aliases: [] },
      { id: "p3", name: "Balaji Traders", aliases: [] },
      { id: "p4", name: "Khan Tiles", aliases: [] },
      { id: "p5", name: "Reddy Steel", aliases: [] },
    ],
    transports: [
      { name: "Eicher", aliases: [] },
      { name: "Tata Ace", aliases: ["chhota hathi", "chota hathi"] },
      { name: "Bolero Pickup", aliases: ["bolero", "pickup"] },
      { name: "Tempo", aliases: [] },
    ],
    entries: [],
    promises: [],
    log: [],
  };
}

let db = null;

function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    db = seed();
    save();
  }
  return db;
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

const id = () => crypto.randomBytes(6).toString("hex");
const today = () => new Date().toISOString().slice(0, 10);

function addEntry(entry, transcript) {
  const d = load();
  const e = { id: id(), at: new Date().toISOString(), day: today(), transcript, removed: false, ...entry };
  d.entries.push(e);
  d.log.push({ at: e.at, what: "saved", entry: e.id, transcript });
  save();
  return e;
}

/** Undo the last saved entry (kept in the file, marked removed). */
function undoLast() {
  const d = load();
  const last = [...d.entries].reverse().find((e) => !e.removed);
  if (!last) return null;
  last.removed = true;
  d.log.push({ at: new Date().toISOString(), what: "removed", entry: last.id });
  save();
  return last;
}

function addParty(name) {
  const d = load();
  const clean = name.trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const found = d.parties.find((p) => p.name.toLowerCase() === clean.toLowerCase());
  if (found) return found;
  const p = { id: id(), name: clean, aliases: [] };
  d.parties.push(p);
  save();
  return p;
}

/** A correction teaches the khata: next time the same misheard word means the same party or vehicle. */
function learnAlias(kind, name, heard) {
  if (!heard) return;
  const d = load();
  const list = kind === "transport" ? d.transports : d.parties;
  const item = list.find((x) => x.name === name);
  const h = heard.toLowerCase().trim();
  if (item && h && item.name.toLowerCase() !== h && !item.aliases.includes(h)) {
    item.aliases.push(h);
    save();
  }
}

function dues() {
  const d = load();
  const byParty = new Map();
  for (const e of d.entries) {
    if (e.removed || !e.party) continue;
    const row = byParty.get(e.party) || { party: e.party, due: 0, oldest: e.day, entries: 0 };
    row.due += e.credit || 0;
    row.entries++;
    if (e.credit && e.day < row.oldest) row.oldest = e.day;
    byParty.set(e.party, row);
  }
  for (const p of d.promises) {
    const row = byParty.get(p.party);
    if (row) row.promise = p.date;
  }
  return [...byParty.values()].filter((r) => r.due > 0).sort((a, b) => (a.oldest < b.oldest ? -1 : 1));
}

function summary(day = today()) {
  const d = load();
  const list = d.entries.filter((e) => !e.removed && e.day === day);
  const sales = list.reduce((s, e) => s + (e.total || 0), 0);
  const cash = list.reduce((s, e) => s + (e.paid || 0), 0);
  const credit = list.reduce((s, e) => s + (e.credit || 0), 0);
  return { day, orders: list.length, sales, cash, credit, owed: dues().reduce((s, r) => s + r.due, 0) };
}

function addPromise(party, date) {
  const d = load();
  d.promises = d.promises.filter((p) => p.party !== party);
  d.promises.push({ party, date, at: new Date().toISOString() });
  save();
}

function reset() {
  db = seed();
  save();
  return db;
}

module.exports = { load, save, addEntry, undoLast, addParty, learnAlias, dues, summary, addPromise, reset };
