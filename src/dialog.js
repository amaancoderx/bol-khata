// The conversation: what the trader just said, plus where the last turn left off (a draft waiting for "haan", a
// question waiting for an answer, a reminder waiting for a yes), gives the reply to speak and the next state.
// Nothing is saved without a spoken yes.

"use strict";

const P = require("./parser");
const store = require("./store");

function known() {
  const d = store.load();
  return { parties: d.parties, transports: d.transports };
}

function waLink(party, amount) {
  return `https://wa.me/?text=${encodeURIComponent(P.reminderText(party, amount, store.load().shop))}`;
}

/** After a draft changes: ask the first open question, or read it back for a yes. */
function next(draft, changed, extra = {}) {
  const { entry, issues } = P.check(draft);
  if (issues.length) return { reply: issues[0].ask, state: { mode: "issue", field: issues[0].field, draft: entry }, draft: entry, issues, ...extra };
  return { reply: P.readBack(entry, changed), state: { mode: "confirm", draft: entry }, draft: entry, issues: [], ...extra };
}

function save(draft, text) {
  const d = draft;
  if (d.party && d.partyHeard) store.learnAlias("party", d.party, d.partyHeard);
  if (d.transport && d.transportHeard && d.transportHeard !== d.transport.toLowerCase()) store.learnAlias("transport", d.transport, d.transportHeard);
  const entry = store.addEntry({
    party: d.party, item: d.item, quantity: d.quantity, unit: d.unit, rate: d.rate, total: d.total, paid: d.paid,
    credit: d.credit, transport: d.transport, transportHeard: d.transportHeard, partyHeard: d.partyHeard, delivery: d.delivery,
  }, text);
  const owes = d.credit ? ` ${d.party} ka ab ${P.fmt(store.dues().find((r) => r.party === d.party)?.due || d.credit)} baaki hai.` : "";
  return { reply: `Likh liya.${owes}`, state: { mode: "idle" }, saved: entry };
}

/** One turn. text: what was heard. state: what the last reply left open. */
function turn(text, state = { mode: "idle" }) {
  const intent = P.intentOf(text);
  const k = known();

  // A draft is waiting for yes or a correction.
  if (state.mode === "confirm" && state.draft) {
    if (intent === "yes") return save(state.draft, text);
    if (intent === "no") return { reply: "Theek hai. Kya badalna hai? Jaise: nahi, 45 drum.", state };
    if (intent === "undo") return { reply: "Theek hai, yeh entry nahi likhi.", state: { mode: "idle" } };
    if (intent === "order") {
      // A whole new order for another party while one waits: the waiting one is dropped, not saved.
      const fresh = P.parseOrder(text, k);
      if (fresh.partyHeard && fresh.party !== state.draft.party && fresh.quantity != null) {
        const r = next(fresh, null);
        return { ...r, reply: `Pichla order nahi likha. ${r.reply}` };
      }
    }
    if (intent === "correction" || intent === "order") {
      const { draft, changed } = P.applyCorrection(state.draft, text, k);
      if (!changed.length) return { reply: "Samjha nahi. Sirf badla hua hissa boliye, jaise: nahi, 45 drum.", state };
      return next(draft, changed, { changed });
    }
  }

  // A question is waiting for its answer ("Rate kitna tha?", "Sharma ji ya Verma ji?", "naya party hai?").
  if (state.mode === "issue" && state.draft) {
    const d = { ...state.draft };
    if (state.field === "party") {
      const p = P.partyIn(text, k.parties);
      if (p) { d.party = p.name; return next(d, null); }
      if (intent === "yes" && d.partyHeard) { d.party = store.addParty(d.partyHeard).name; d.partyHeard = null; return next(d, null, { newParty: d.party }); }
      const words = P.tokenize(text).filter((t) => !["naya", "nayi", "party", "hai", "haan", "ji", "naam", "ka", "ki"].includes(t));
      if (words.length && words.length <= 3 && !P.readNumber(words, 0)) { d.party = store.addParty(words.join(" ")).name; d.partyHeard = null; return next(d, null, { newParty: d.party }); }
    } else {
      const tokens = P.tokenize(text);
      for (let i = 0; i < tokens.length; i++) {
        const n = P.readNumber(tokens, i);
        if (n) { d[state.field] = n.value; break; }
      }
      if (state.field === "total" && intent === "yes") d.totalSaid = null;
      if (d[state.field] != null || state.field === "total") {
        if (state.field === "quantity" || state.field === "rate") { d.total = null; if (!d.creditHalf && !d.creditAll) { d.paid = null; d.credit = d.credit; } }
        return next(d, null);
      }
    }
    if (intent === "undo" || intent === "no") return { reply: "Theek hai, chhod diya.", state: { mode: "idle" } };
    return { reply: `Samjha nahi. ${P.check(d).issues[0]?.ask || ""}`.trim(), state };
  }

  // A reminder is waiting for yes.
  if (state.mode === "remind" && state.party) {
    if (intent === "yes") return { reply: `${state.party} ko WhatsApp reminder taiyaar hai. Bhej dijiye.`, state: { mode: "idle" }, whatsapp: waLink(state.party, state.amount) };
    if (intent === "no") return { reply: "Theek hai, nahi bheja.", state: { mode: "idle" } };
  }

  switch (intent) {
    case "order": {
      const draft = P.parseOrder(text, k);
      return next(draft, null);
    }
    case "dues": {
      const p = P.partyIn(text, k.parties);
      const rows = store.dues();
      if (p) {
        const row = rows.find((r) => r.party === p.name);
        if (!row) return { reply: `${p.name} ka kuch baaki nahi hai.`, state: { mode: "idle" }, dues: rows };
        // Whole days between the oldest unpaid entry and today (same day = "aaj ka").
        const days = Math.max(0, Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(row.oldest)) / 86400000));
        const promise = row.promise ? ` ${row.promise} ko dene bola tha.` : "";
        return { reply: `${p.name} ka ${P.fmt(row.due)} baaki hai, ${days ? days + " din se" : "aaj ka"}.${promise} WhatsApp pe yaad dilaun?`, state: { mode: "remind", party: p.name, amount: row.due }, dues: rows };
      }
      if (!rows.length) return { reply: "Kisi ka kuch baaki nahi hai.", state: { mode: "idle" }, dues: rows };
      const total = rows.reduce((s, r) => s + r.due, 0);
      return { reply: `Kul ${P.fmt(total)} baaki hai. Sabse purana: ${rows[0].party}, ${P.fmt(rows[0].due)}.`, state: { mode: "idle" }, dues: rows };
    }
    case "remind": {
      const p = P.partyIn(text, k.parties);
      const row = p && store.dues().find((r) => r.party === p.name);
      if (!row) return { reply: p ? `${p.name} ka kuch baaki nahi hai.` : "Kis party ko yaad dilana hai?", state: { mode: "idle" } };
      return { reply: `${p.name} ko ${P.fmt(row.due)} ka reminder bhejoon?`, state: { mode: "remind", party: p.name, amount: row.due } };
    }
    case "promise": {
      const p = P.partyIn(text, k.parties);
      const word = P.tokenize(text).find((t) => t in P.DAY);
      if (!p || !word) return { reply: "Kaun, aur kab dega? Jaise: Sharma ji ne parso dene bola.", state: { mode: "idle" } };
      const d = new Date(); d.setDate(d.getDate() + P.DAY[word]);
      const date = d.toISOString().slice(0, 10);
      store.addPromise(p.name, date);
      return { reply: `Theek hai. ${p.name} ne ${date} ko dene bola, us din yaad dilaunga.`, state: { mode: "idle" }, promise: { party: p.name, date } };
    }
    case "summary": {
      const s = store.summary();
      return { reply: `Aaj ${s.orders} order. Bikri ${P.fmt(s.sales)}, cash ${P.fmt(s.cash)}, naya udhaar ${P.fmt(s.credit)}. Bazaar mein kul ${P.fmt(s.owed)} baaki.`, state: { mode: "idle" }, summary: s };
    }
    case "undo": {
      const e = store.undoLast();
      return { reply: e ? `Pichli entry hata di: ${e.party}, ${P.fmt(e.total)}.` : "Hatane ko koi entry nahi hai.", state: { mode: "idle" }, removed: e };
    }
    case "add_party": {
      const tokens = P.tokenize(text);
      const at = tokens.findIndex((t) => ["party", "customer", "grahak"].includes(t));
      const name = tokens.slice(at + 1).filter((t) => !["add", "jodo", "banao", "hai", "ka", "naam"].includes(t)).join(" ");
      if (!name) return { reply: "Party ka naam boliye.", state: { mode: "idle" } };
      const p = store.addParty(name);
      return { reply: `${p.name} jod diya.`, state: { mode: "idle" }, newParty: p.name };
    }
    case "yes":
    case "no":
      return { reply: "Order boliye, jaise: Sharma ji ko 40 drum, 1,400 ka ek.", state: { mode: "idle" } };
    default:
      return { reply: "Samjha nahi. Order boliye, jaise: Sharma ji ko 40 drum, 1,400 ka ek, aadha udhaar.", state: { mode: "idle" } };
  }
}

module.exports = { turn };
