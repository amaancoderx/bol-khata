"use strict";
const test = require("node:test");
const assert = require("node:assert");
const P = require("../src/parser");

const known = {
  parties: [{ name: "Sharma ji", aliases: [] }, { name: "Verma ji", aliases: [] }, { name: "Reddy Steel", aliases: [] }],
  transports: [{ name: "Eicher", aliases: [] }, { name: "Tata Ace", aliases: ["chhota hathi"] }],
};

test("spoken numbers", () => {
  const n = (s) => P.readNumber(P.tokenize(s), 0).value;
  assert.equal(n("dedh sau"), 150);
  assert.equal(n("dhai hazaar"), 2500);
  assert.equal(n("saadhe teen hazaar"), 3500);
  assert.equal(n("do sau pachaas"), 250);
  assert.equal(n("1 lakh 20 hazaar"), 120000);
  assert.equal(n("1,400"), 1400);
});

test("a full order, with a misheard truck", () => {
  const e = P.check(P.parseOrder("Sharma ji ko 40 drum, 1,400 ka ek, kal Aishwarya se bhejna, aadha udhaar", known)).entry;
  assert.equal(e.party, "Sharma ji");
  assert.equal(e.quantity, 40);
  assert.equal(e.unit, "drum");
  assert.equal(e.rate, 1400);
  assert.equal(e.total, 56000);
  assert.equal(e.credit, 28000);
  assert.equal(e.transport, "Eicher");
  assert.equal(e.deliveryWord, "kal");
});

test("Hindi script works too", () => {
  const e = P.check(P.parseOrder("शर्मा जी को 20 बोरी 850 का एक", known)).entry;
  assert.equal(e.party, "Sharma ji");
  assert.equal(e.quantity, 20);
  assert.equal(e.unit, "bori");
  assert.equal(e.total, 17000);
});

test("never guesses: a missing rate is asked for", () => {
  const { issues } = P.check(P.parseOrder("Sharma ji ko 40 drum", known));
  assert.equal(issues[0].field, "rate");
  assert.match(issues[0].ask, /Rate kitna/);
});

test("wrong total said out loud is caught", () => {
  const { entry, issues } = P.check(P.parseOrder("Reddy ji ko 40 drum 1400 ka ek, total 50000", known));
  assert.equal(entry.total, 56000);
  assert.equal(issues[0].field, "total");
});

test("a correction changes only what it names", () => {
  const draft = P.check(P.parseOrder("Sharma ji ko 40 drum, 1,400 ka ek, aadha udhaar", known)).entry;
  const { draft: d, changed } = P.applyCorrection(draft, "nahi, 45 drum", known);
  const e = P.check(d).entry;
  assert.deepEqual(changed.includes("quantity"), true);
  assert.equal(e.party, "Sharma ji");
  assert.equal(e.total, 63000);
  assert.equal(e.credit, 31500);
});

test("intents", () => {
  assert.equal(P.intentOf("haan"), "yes");
  assert.equal(P.intentOf("nahi, 45 drum"), "correction");
  assert.equal(P.intentOf("Sharma ji ka kitna baaki hai"), "dues");
  assert.equal(P.intentOf("aaj ka hisaab"), "summary");
  assert.equal(P.intentOf("pichla wala hatao"), "undo");
  assert.equal(P.intentOf("Sharma ji ne parso dene bola"), "promise");
  assert.equal(P.intentOf("bhej do"), "unknown");
});

test("sound-alike names", () => {
  assert.equal(P.matchName("sarma", known.parties).match.name, "Sharma ji");
  assert.equal(P.matchName("varma", known.parties).match.name, "Verma ji");
});
