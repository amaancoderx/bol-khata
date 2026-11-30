// Bol Khata: turns what a trader says ("Sharma ji ko 40 drum, 1,400 ka ek, kal Eicher se bhejna, aadha udhaar")
// into a khata entry, and works out what he wants (save, correct, ask dues, summary, undo).
// Pure functions, no network: the same text always gives the same entry, so it can be tested and trusted.

"use strict";

const { translit } = require("./translit");

// ---------- Spoken numbers (Hindi, Hinglish, English) ----------

const SMALL = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chhe: 6, chhah: 6, che: 6, six: 6, saat: 7, sat: 7, seven: 7, aath: 8, ath: 8, eight: 8, nau: 9, nine: 9,
  das: 10, dus: 10, ten: 10, gyarah: 11, barah: 12, baarah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16,
  satrah: 17, atharah: 18, unnis: 19, bees: 20, bis: 20, twenty: 20, pachees: 25, pachchis: 25, tees: 30, thirty: 30,
  chalis: 40, chaalis: 40, forty: 40, pachas: 50, pachaas: 50, fifty: 50, saath: 60, sixty: 60, sattar: 70, seventy: 70,
  assi: 80, eighty: 80, nabbe: 90, ninety: 90,
};
const SCALE = { sau: 100, hundred: 100, hazaar: 1000, hazar: 1000, hajar: 1000, hajaar: 1000, thousand: 1000, k: 1000, lakh: 100000, lac: 100000, crore: 10000000, karod: 10000000 };
const FRACTION = { dedh: 1.5, derh: 1.5, dhai: 2.5, dhaai: 2.5, adhai: 2.5 };
const OFFSET = { saadhe: 0.5, sadhe: 0.5, sava: 0.25, sawa: 0.25, paune: -0.25 };

function isNumberWord(t) {
  return /^\d+(\.\d+)?$/.test(t) || t in SMALL || t in SCALE || t in FRACTION || t in OFFSET;
}

/** Reads the number that starts at tokens[i]: "40", "1400", "dedh sau", "dhai hazaar", "saadhe teen", "1 lakh 20 hazaar".
 * Returns { value, end } (end is exclusive) or null. */
function readNumber(tokens, i) {
  let total = 0;
  let current = null;
  let offset = 0;
  let used = 0;
  let j = i;
  for (; j < tokens.length; j++) {
    const t = tokens[j];
    if (/^\d+(\.\d+)?$/.test(t)) {
      if (current !== null) break; // two plain numbers in a row are two numbers
      current = Number(t) + offset;
      offset = 0;
    } else if (t in FRACTION) {
      if (current !== null) break;
      current = FRACTION[t];
    } else if (t in OFFSET) {
      if (current !== null) break;
      offset = OFFSET[t];
    } else if (t in SMALL) {
      if (current !== null && !(current >= 100 && current % 100 === 0)) break; // "do sau pachaas" = 250, "ek do" = two numbers
      current = (current || 0) + SMALL[t] + offset;
      offset = 0;
    } else if (t in SCALE) {
      if (current === null && t === "k") break;
      const scale = SCALE[t];
      if (scale === 100) current = (current === null ? 1 : current) * 100;
      else {
        total += (current === null ? 1 : current) * scale;
        current = null;
      }
    } else break;
    used++;
  }
  if (!used) return null;
  const value = Math.round((total + (current || 0)) * 100) / 100;
  if (!value) return null;
  return { value, end: j };
}

// Words that are numbers only when an amount clearly follows ("do drum"), not in "bhej do" or "1400 ka ek".
const AMBIGUOUS = new Set(["do", "ek", "che", "sat", "tin", "na", "bis", "ath"]);

// ---------- Words the trader uses ----------

const UNITS = ["drum", "drums", "bori", "boriyan", "bag", "bags", "katta", "katte", "box", "boxes", "peti", "kg", "kilo", "ton", "tonne", "quintal", "piece", "pieces", "pcs", "carton", "sheet", "sheets", "litre", "liter", "packet", "packets", "dabba", "dabbe", "bundle", "rod", "rods", "pipe", "pipes", "tile", "tiles", "bag"];
const UNIT_NAME = { drums: "drum", boriyan: "bori", bags: "bag", katte: "katta", boxes: "box", kilo: "kg", tonne: "ton", pieces: "piece", pcs: "piece", sheets: "sheet", liter: "litre", packets: "packet", dabbe: "dabba", rods: "rod", pipes: "pipe", tiles: "tile" };
const YES = ["haan", "ha", "haa", "han", "hanji", "haanji", "ji", "sahi", "theek", "thik", "ok", "okay", "yes", "save", "likh", "likho", "pakka", "bilkul"];
const NO = ["nahi", "nahin", "na", "no", "galat", "mat", "cancel"];

const HONORIFIC = ["ji", "bhai", "bhaiya", "seth", "sahab", "saab", "sir", "madam", "didi", "uncle"];
const STOP = new Set(["ko", "ka", "ki", "ke", "se", "aur", "or", "the", "a", "to", "toh", "hai", "tha", "bhejna", "bhejo", "dena", "do_", "please", "ek"]);

/** Lower case, Latin letters (Devanagari is transliterated), numbers without grouping commas, simple tokens. */
function tokenize(text) {
  let s = translit(String(text || "")).toLowerCase();
  s = s.replace(/(\d),(?=\d)/g, "$1").replace(/₹|(rs\.?|rupees?|rupaye|rupaiye|rupay)(?=[^a-z]|$)/g, " rs ");
  s = s.replace(/(\d)(k)\b/g, "$1 k").replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2");
  return s.split(/[^a-z0-9.]+/).map((t) => t.replace(/^\.+|\.+$/g, "")).filter(Boolean).map(normalWord);
}

// Spellings that speech-to-text (and Devanagari spelled out) produce for the same word.
const SPELLING = { dram: "drum", drm: "drum", baig: "bag", baag: "bag", kilo: "kg", petee: "peti", pety: "peti", boree: "bori", bori_: "bori", udhar: "udhaar", udaar: "udhaar", baki: "baaki", hazar: "hazaar", hajar: "hazaar", parson: "parso", parsoon: "parso", haa: "haan", ha: "haan", nahin: "nahi", naheen: "nahi" };
function normalWord(t) {
  if (SPELLING[t]) return SPELLING[t];
  if (t.length > 3 && /[a-z]/.test(t)) t = t.replace(/ee$/, "i").replace(/aa$/, "a");
  return SPELLING[t] || t;
}

// ---------- Sound-alike matching for names (Sharma/Sarma, Eicher/Aishwarya) ----------

/** A rough Hinglish sound key: groups letters that speech-to-text mixes up. */
function soundKey(word) {
  let w = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
  w = w.replace(/ph/g, "f").replace(/(kh|gh|q)/g, "k").replace(/(bh)/g, "b").replace(/(dh|th)/g, "d").replace(/(sh|ch|s|z|j|x)/g, "s")
    .replace(/w/g, "v").replace(/c/g, "k").replace(/t/g, "d").replace(/g/g, "k").replace(/y/g, "i").replace(/h/g, "");
  const first = w[0] || "";
  const rest = w.slice(1).replace(/[aeiou]/g, "").replace(/(.)\1+/g, "$1");
  return (/[aeiou]/.test(first) ? "a" : first) + rest;
}

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** 0 = same, 1 = unrelated. Compares spelling and sound, so "verma" is near "varma" but not "sharma". */
function distance(heard, name) {
  const a = heard.toLowerCase().replace(/[^a-z ]/g, "").trim();
  const b = name.toLowerCase().replace(/[^a-z ]/g, "").trim();
  if (!a || !b) return 1;
  if (a === b) return 0;
  const spell = editDistance(a, b) / Math.max(a.length, b.length);
  const ka = soundKey(a), kb = soundKey(b);
  const sound = editDistance(ka, kb) / Math.max(ka.length, kb.length, 1);
  return Math.min(spell, sound * 0.9);
}

/**
 * Finds who was meant among known names (each { name, aliases }). Learned aliases (past corrections) win outright.
 * Returns { match, candidates, confidence } where candidates are the close ones when it is not sure.
 */
function matchName(heard, known) {
  if (!heard) return { match: null, candidates: [], confidence: 0 };
  const h = heard.toLowerCase().trim();
  for (const k of known) if ((k.aliases || []).some((a) => a.toLowerCase() === h)) return { match: k, candidates: [k], confidence: 1 };
  const scored = known
    .map((k) => {
      const base = k.name.toLowerCase().replace(/\b(ji|bhai|traders?|steel|tiles|store|stores)\b/g, "").trim();
      return { k, d: Math.min(distance(h, base), distance(h, k.name)) };
    })
    .sort((x, y) => x.d - y.d);
  if (!scored.length || scored[0].d > 0.45) return { match: null, candidates: [], confidence: 0 };
  const close = scored.filter((s) => s.d - scored[0].d < 0.12 && s.d <= 0.45);
  if (close.length > 1 && scored[0].d > 0) return { match: null, candidates: close.map((s) => s.k), confidence: 1 - scored[0].d };
  return { match: scored[0].k, candidates: [scored[0].k], confidence: 1 - scored[0].d };
}

// ---------- What does he want? ----------

function has(tokens, words) {
  return tokens.some((t) => words.includes(t));
}
function phrase(text, re) {
  return re.test(tokenize(text).join(" "));
}

/** The kind of thing said: an order, a yes, a no (maybe with a correction), a dues question, a summary, undo, a promise. */
function intentOf(text) {
  const tokens = tokenize(text);
  const joined = tokens.join(" ");
  if (!tokens.length) return "empty";
  if (/\b(pichla|pichhla|last|aakhri)\b.*\b(hatao|hata|delete|cancel|undo|mitao)\b|\bundo\b/.test(joined)) return "undo";
  if (/\b(aaj|aj|din)\b.*\b(hisaab|hisab|summary|total)\b|\bsummary\b/.test(joined)) return "summary";
  if (/\b(yaad|reminder|remind)\b/.test(joined)) return "remind";
  if (/\b(dene|dega|dunga|denge|pay)\b.*\b(bola|bole|kaha|promise|wada|vada)\b|\bne\b.*\b(kal|parso|parson|monday|tuesday)\b.*\b(dene|dega)\b/.test(joined)) return "promise";
  if (/\b(baaki|baki|udhaar|udhar|dues|bakaya)\b.*\b(kitna|kitne|kya|batao|hai)\b|\bkitna\b.*\b(baaki|baki|udhaar|udhar|lena)\b/.test(joined)) return "dues";
  if (/\b(naya|nayi|new)\b.*\b(party|customer|grahak)\b|\bparty\b.*\b(add|jodo|banao)\b/.test(joined)) return "add_party";
  const numbers = tokens.some((t, i) => !AMBIGUOUS.has(t) && readNumber(tokens, i));
  if (tokens.length <= 3 && has(tokens, YES) && !has(tokens, NO)) return "yes";
  if (has(tokens, NO) && tokens.indexOf(tokens.find((t) => NO.includes(t))) <= 1) return numbers || tokens.length > 2 ? "correction" : "no";
  return numbers ? "order" : "unknown";
}

// ---------- The order itself ----------

const DAY = { aaj: 0, aj: 0, today: 0, kal: 1, tomorrow: 1, parso: 2, parson: 2, narso: 3 };

/**
 * Reads every field it can from what was said. Fields not said stay null: nothing is guessed.
 * known: { parties: [{name, aliases}], transports: [{name, aliases}] }
 */
function parseOrder(text, known = { parties: [], transports: [] }, now = new Date()) {
  const tokens = tokenize(text);
  const out = { party: null, partyHeard: null, partyOptions: [], item: null, quantity: null, unit: null, rate: null, total: null, totalSaid: null, paid: null, credit: null, creditHalf: false, creditAll: false, transport: null, transportHeard: null, delivery: null, deliveryWord: null };

  // Numbers with what comes right after them.
  const nums = [];
  for (let i = 0; i < tokens.length; i++) {
    const n = readNumber(tokens, i);
    const lone = n && n.end === i + 1 && AMBIGUOUS.has(tokens[i]);
    if (lone && !UNITS.includes(tokens[i + 1]) && !(tokens[i + 1] in SCALE)) continue;
    if (n) {
      nums.push({ value: n.value, start: i, end: n.end, next: tokens.slice(n.end, n.end + 3), prev: tokens.slice(Math.max(0, i - 2), i) });
      i = n.end - 1;
    }
  }
  const taken = new Set();
  const take = (n) => (taken.add(n), n.value);

  for (const n of nums) {
    const [a, b] = n.next;
    if (a && UNITS.includes(a) && out.quantity == null) {
      out.quantity = take(n);
      out.unit = UNIT_NAME[a] || a;
      if (b && !STOP.has(b) && !isNumberWord(b) && !HONORIFIC.includes(b) && b !== "rs") out.item = b;
    }
  }
  for (const n of nums) {
    if (taken.has(n)) continue;
    const [a, b, c] = n.next;
    const after = [a, b, c].join(" ");
    if (/^(rs )?(ka|ke|ki) (ek|hisaab|hisab|rate|piece|per)/.test(after) || /^(rs )?(per|each|rate)/.test(after) || /^rs (ka|ke)$/.test(after.trim()) || n.prev.includes("rate") || n.prev.includes("bhav")) {
      if (out.rate == null) out.rate = take(n);
    }
  }
  for (const n of nums) {
    if (taken.has(n)) continue;
    const after = n.next.join(" ");
    if (/^(rs )?(udhaar|udhar|baaki|baki|credit|bakaya)/.test(after)) out.credit = take(n);
    else if (/^(rs )?(diya|diye|jama|cash|advance|mila|paid|de diya)/.test(after) || n.prev.includes("advance")) out.paid = take(n);
    else if (/^(rs )?(total|kul)/.test(after) || n.prev.includes("total") || n.prev.includes("kul")) out.totalSaid = take(n);
  }
  // One number left and no quantity: "Sharma ji ko 40, 1400 ka ek" -> the bare number is the quantity.
  const rest = nums.filter((n) => !taken.has(n));
  if (out.quantity == null && rest.length) out.quantity = take(rest[0]);
  if (out.rate == null && rest.length > 1) out.rate = take(rest[1]);

  const joined = tokens.join(" ");
  if (/\b(aadha|adha|half|aadhe)\b.{0,12}\b(udhaar|udhar|baaki|baki|credit)/.test(joined)) out.creditHalf = true;
  if (/\b(poora|pura|sab|saara|sara|full)\b.{0,12}\b(udhaar|udhar|baaki|baki|credit)/.test(joined)) out.creditAll = true;

  // When: aaj / kal / parso.
  for (const t of tokens) if (t in DAY) {
    out.deliveryWord = t;
    const d = new Date(now);
    d.setDate(d.getDate() + DAY[t]);
    out.delivery = d.toISOString().slice(0, 10);
    break;
  }

  // Transport: "<X> se bhejna", or a known vehicle anywhere.
  const seAt = tokens.findIndex((t, i) => t === "se" && /^(bhej|bhij|jana|jayega|jaega|dispatch|send)/.test(tokens[i + 1] || ""));
  const transports = known.transports || [];
  if (seAt > 0) {
    const heard = tokens.slice(Math.max(0, seAt - 2), seAt).filter((t) => !STOP.has(t) && !isNumberWord(t) && !(t in DAY)).join(" ");
    const last = tokens[seAt - 1];
    const m = matchName(heard, transports).match || matchName(last, transports).match;
    out.transportHeard = last;
    out.transport = m ? m.name : last;
  } else {
    for (const t of tokens) {
      const m = transports.find((x) => x.name.toLowerCase().split(" ")[0] === t || (x.aliases || []).includes(t));
      if (m) { out.transport = m.name; out.transportHeard = t; break; }
    }
  }

  // Party: the words before "ji"/"bhai" or before "ko"/"ke liye"/"ka order".
  let heard = null;
  const hon = tokens.findIndex((t) => HONORIFIC.includes(t));
  const ko = tokens.findIndex((t, i) => t === "ko" || (t === "ke" && tokens[i + 1] === "liye") || (t === "ka" && tokens[i + 1] === "order"));
  const cut = hon > 0 && (ko < 0 || hon < ko) ? hon : ko;
  if (cut > 0) {
    const words = [];
    for (let i = cut - 1; i >= 0 && words.length < 2; i--) {
      const t = tokens[i];
      if (STOP.has(t) || isNumberWord(t) || UNITS.includes(t) || t in DAY || t === "rs") break;
      words.unshift(t);
    }
    heard = words.join(" ") || null;
  } else {
    // No marker: try every word against the party list.
    for (const t of tokens) {
      if (STOP.has(t) || isNumberWord(t) || t.length < 3) continue;
      const m = matchName(t, known.parties || []);
      if (m.match && m.confidence > 0.8) { heard = t; break; }
    }
  }
  if (heard) {
    out.partyHeard = heard;
    const m = matchName(heard, known.parties || []);
    if (m.match) out.party = m.match.name;
    else out.partyOptions = m.candidates.map((c) => c.name);
  }
  return out;
}

// ---------- Checks and the read-back ----------

/** Fills the totals from what was said and lists what is still missing or does not add up. Never invents a number. */
function check(entry) {
  const e = { ...entry };
  const issues = [];
  if (e.quantity != null && e.rate != null) {
    e.total = Math.round(e.quantity * e.rate * 100) / 100;
    if (e.totalSaid != null && Math.abs(e.totalSaid - e.total) > 0.5) issues.push({ field: "total", ask: `${fmt(e.quantity)} x ${fmt(e.rate)} to ${fmt(e.total)} hota hai, ${fmt(e.totalSaid)} nahi. ${fmt(e.total)} likhoon?` });
  } else if (e.totalSaid != null) e.total = e.totalSaid;
  if (e.total != null) {
    if (e.creditHalf) e.credit = Math.round(e.total / 2);
    if (e.creditAll) e.credit = e.total;
    if (e.paid != null && e.credit == null) e.credit = Math.max(0, e.total - e.paid);
    if (e.credit != null && e.paid == null) e.paid = Math.max(0, e.total - e.credit);
    if (e.credit == null && e.paid == null) { e.paid = e.total; e.credit = 0; }
    if (e.credit > e.total) issues.push({ field: "credit", ask: `Udhaar ${fmt(e.credit)} total ${fmt(e.total)} se zyada hai. Kitna udhaar hai?` });
  }
  if (!e.party) issues.push({ field: "party", ask: e.partyOptions && e.partyOptions.length > 1 ? `${e.partyOptions.slice(0, 2).join(" ya ")}?` : e.partyHeard ? `${titleCase(e.partyHeard)} naya party hai? Haan boliye, ya sahi naam boliye.` : "Kis party ka order hai?" });
  if (e.quantity == null) issues.push({ field: "quantity", ask: "Kitna maal? Quantity boliye." });
  if (e.rate == null && e.totalSaid == null) issues.push({ field: "rate", ask: "Rate kitna tha?" });
  return { entry: e, issues };
}

/** Applies a spoken correction ("nahi, 45 drum") to a draft: only the fields it names change. */
function applyCorrection(draft, text, known) {
  const fix = parseOrder(text.replace(/^\s*(nahi|nahin|no|galat|na)\b[\s,]*/i, ""), known);
  const next = { ...draft };
  const changed = [];
  for (const f of ["party", "quantity", "unit", "item", "rate", "totalSaid", "paid", "credit", "transport", "delivery", "deliveryWord"]) {
    if (fix[f] != null && fix[f] !== draft[f]) { next[f] = fix[f]; changed.push(f); }
  }
  if (fix.partyHeard && !fix.party && fix.partyOptions.length) { next.party = null; next.partyOptions = fix.partyOptions; changed.push("party"); }
  if (fix.creditHalf || fix.creditAll) { next.creditHalf = fix.creditHalf; next.creditAll = fix.creditAll; next.credit = null; next.paid = null; changed.push("credit"); }
  if (changed.includes("quantity") || changed.includes("rate")) { next.total = null; if (!changed.includes("credit") && (draft.creditHalf || draft.creditAll)) { next.credit = null; next.paid = null; } else if (!changed.includes("credit")) { next.paid = null; next.credit = draft.credit && draft.paid ? null : draft.credit; if (draft.paid && draft.credit) next.credit = null; } }
  if (changed.includes("party")) next.partyHeard = fix.partyHeard;
  return { draft: next, changed };
}

function fmt(n) {
  if (n == null) return "";
  return Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
function titleCase(s) {
  return String(s || "").replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** What Bol Khata says back before saving. Only the changed part after a correction. */
function readBack(e, changed) {
  const when = e.deliveryWord ? { aaj: "aaj", aj: "aaj", today: "aaj", kal: "kal", tomorrow: "kal", parso: "parso", parson: "parso", narso: "narso" }[e.deliveryWord] : null;
  if (changed && changed.length && !changed.includes("party")) {
    const bits = [];
    if (changed.includes("quantity") || changed.includes("unit")) bits.push(`${fmt(e.quantity)} ${e.unit || ""}`.trim());
    if (changed.includes("rate")) bits.push(`${fmt(e.rate)} ka ek`);
    if (e.total != null) bits.push(`total ${fmt(e.total)}`);
    if (e.credit) bits.push(`${fmt(e.credit)} udhaar`);
    if (changed.includes("transport")) bits.push(`${e.transport} se`);
    return `${bits.join(", ")}. Sahi hai?`;
  }
  const bits = [e.party];
  bits.push(`${fmt(e.quantity)} ${e.unit || ""}${e.item ? " " + e.item : ""}`.trim());
  if (e.rate != null) bits.push(`${fmt(e.rate)} ka ek`);
  if (e.total != null) bits.push(`total ${fmt(e.total)}`);
  if (e.credit) bits.push(`${fmt(e.credit)} udhaar`);
  if (e.transport) bits.push(`${when ? when + " " : ""}${e.transport} se`);
  else if (when) bits.push(`${when} delivery`);
  return `${bits.filter(Boolean).join(", ")}. Sahi hai?`;
}

/** The polite Hindi reminder sent to a party, only after the trader says yes. */
function reminderText(party, amount, shop) {
  return `Namaste ${party}, ${shop || "hamari dukaan"} ki taraf se yaad dila rahe hain: aapka ${fmt(amount)} rupaye baaki hai. Jab suvidha ho, bhej dijiye. Dhanyavaad.`;
}

/** Who a dues / promise / reminder question is about. */
function partyIn(text, parties) {
  const tokens = tokenize(text).filter((t) => !STOP.has(t) && !HONORIFIC.includes(t) && !isNumberWord(t) && t.length > 2);
  let best = null;
  for (let i = 0; i < tokens.length; i++)
    for (const span of [tokens.slice(i, i + 2).join(" "), tokens[i]]) {
      const m = matchName(span, parties);
      if (m.match && (!best || m.confidence > best.confidence)) best = m;
    }
  return best && best.confidence > 0.6 ? best.match : null;
}

module.exports = { tokenize, readNumber, soundKey, matchName, intentOf, parseOrder, check, applyCorrection, readBack, reminderText, partyIn, fmt, DAY };
