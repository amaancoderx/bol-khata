// Bol Khata in the browser: the trader speaks, the server works out the entry, the app reads it back aloud and
// listens for "haan" or a correction. Speech recognition and speech output are the browser's own (no key needed).

"use strict";

const $ = (id) => document.getElementById(id);
const rupee = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
let state = { mode: "idle" };
let lang = localStorage.getItem("bk.lang") || "en-IN";
let listening = false;
let rec = null;

// ---------- Speaking back ----------

function voiceFor(l) {
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.lang === l) || voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang === "hi-IN") || null;
}

/** Says the reply, then calls done (used to listen again when an answer is expected). */
function speak(text, done) {
  if (!("speechSynthesis" in window)) return done && done();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/₹/g, "").replace(/(\d),(?=\d)/g, "$1"));
  u.voice = voiceFor("en-IN");
  u.lang = u.voice ? u.voice.lang : "en-IN";
  u.rate = 1.02;
  u.onend = () => done && done();
  u.onerror = () => done && done();
  speechSynthesis.speak(u);
}

// ---------- Listening ----------

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function listen() {
  if (!Recognition) {
    $("hint").innerHTML = "Is browser mein awaaz nahi chalti. Chrome kholiye, ya neeche likh ke boliye.<br><i>Voice needs Chrome. You can type below.</i>";
    document.querySelector(".type").open = true;
    return;
  }
  if (listening) return rec && rec.stop();
  speechSynthesis.cancel();
  rec = new Recognition();
  rec.lang = lang;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = "";
  rec.onstart = () => { listening = true; $("mic").classList.add("on"); $("heard").textContent = "Sun raha hoon..."; $("heard").classList.add("live"); };
  rec.onresult = (e) => {
    let interim = "";
    finalText = "";
    for (const r of e.results) (r.isFinal ? (finalText += r[0].transcript) : (interim += r[0].transcript));
    $("heard").textContent = finalText || interim;
  };
  rec.onerror = (e) => {
    if (e.error === "no-speech") $("heard").textContent = "Awaaz nahi aayi. Mic dabake phir boliye.";
    else if (e.error === "not-allowed") $("heard").textContent = "Mic ki permission dijiye.";
    else $("heard").textContent = "Awaaz saaf nahi aayi, ek baar phir boliye.";
  };
  rec.onend = () => {
    listening = false;
    $("mic").classList.remove("on");
    $("heard").classList.remove("live");
    if (finalText.trim()) say(finalText.trim());
  };
  rec.start();
}

// ---------- One turn ----------

async function say(text) {
  $("heard").textContent = `"${text}"`;
  $("reply").textContent = "Samajh raha hoon...";
  try {
    const r = await fetch("/api/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, state }) });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || "error");
    show(out);
    const waiting = ["confirm", "issue", "remind"].includes(out.state.mode);
    // Hands-free: when a yes or an answer is expected, it listens again right after speaking.
    speak(out.reply, () => { if (waiting && Recognition && !document.hidden) listen(); });
    if (out.saved || out.removed || out.promise || out.newParty) refresh();
  } catch (e) {
    $("reply").textContent = "Server se baat nahi ho payi. Phir koshish kijiye.";
  }
}

function field(label, value, missing, sub, kind) {
  return `<div class="f ${missing ? "missing" : sub ? "fixed" : kind || ""}"><small>${label}</small><b>${value ?? "?"}</b>${sub ? `<div class="heardas">${sub}</div>` : ""}</div>`;
}

function show(out) {
  state = out.state;
  $("reply").textContent = out.reply;
  const d = out.draft;
  const card = $("card");
  if (d && (state.mode === "confirm" || state.mode === "issue")) {
    const miss = new Set((out.issues || []).map((i) => i.field));
    const partySub = d.partyHeard && d.party && d.partyHeard.toLowerCase() !== d.party.toLowerCase().replace(/ ji$/, "") ? `suna: "${d.partyHeard}"` : "";
    const truckSub = d.transportHeard && d.transport && d.transportHeard.toLowerCase() !== d.transport.toLowerCase().split(" ")[0] ? `suna: "${d.transportHeard}"` : "";
    card.innerHTML = `
      <div class="party ${miss.has("party") ? "f missing" : ""}">${d.party || (d.partyOptions && d.partyOptions.length ? d.partyOptions.join(" / ") + "?" : "Party?")}</div>
      ${partySub ? `<div class="heardas">${partySub}</div>` : ""}
      <div class="grid">
        ${field("Maal · Quantity", d.quantity != null ? `${d.quantity.toLocaleString("en-IN")} ${d.unit || ""}${d.item ? " " + d.item : ""}` : null, miss.has("quantity"), "", "num")}
        ${field("Rate", d.rate != null ? rupee(d.rate) : null, miss.has("rate"), "", "num")}
        ${field("Gaadi · Transport", d.transport || "-", false, truckSub)}
        ${field("Kab · Delivery", d.deliveryWord || "-", false)}
        ${field("Cash", d.paid != null ? rupee(d.paid) : "-", false)}
        ${field("Udhaar", d.credit != null ? rupee(d.credit) : "-", miss.has("credit"))}
        <div class="f total ${miss.has("total") ? "missing" : ""}"><small>Total</small><b>${d.total != null ? rupee(d.total) : "?"}</b></div>
      </div>`;
    card.classList.remove("hidden");
  } else card.classList.add("hidden");
  $("actions").classList.toggle("hidden", !(state.mode === "confirm" || state.mode === "remind"));
  $("yes").textContent = state.mode === "remind" ? "Haan, bhejo" : "Haan, likho";
  const wa = $("wa");
  if (out.whatsapp) { wa.href = out.whatsapp; wa.classList.remove("hidden"); } else wa.classList.add("hidden");
}

// ---------- The khata ----------

async function refresh() {
  const k = await (await fetch("/api/khata")).json();
  $("sales").textContent = rupee(k.today.sales);
  $("cash").textContent = rupee(k.today.cash);
  $("owed").textContent = rupee(k.today.owed);
  const today = new Date().toISOString().slice(0, 10);
  const entries = k.entries.filter((e) => e.day === today);
  $("entries").innerHTML = entries.length
    ? entries.map((e) => `<li><div><b>${e.party}</b><small>${e.quantity ?? ""} ${e.unit || ""} x ${rupee(e.rate)}${e.transport ? " · " + e.transport : ""}</small></div><div style="text-align:right"><b>${rupee(e.total)}</b>${e.credit ? `<small>udhaar ${rupee(e.credit)}</small>` : ""}</div></li>`).join("")
    : `<li class="empty">Abhi koi entry nahi</li>`;
  $("dues").innerHTML = k.dues.length
    ? k.dues.map((r) => `<li><div><b>${r.party}</b><small>${r.oldest}${r.promise ? " · dene bola " + r.promise : ""}</small></div><div style="text-align:right"><b>${rupee(r.due)}</b><a href="#" data-remind="${r.party}">Yaad dilao</a></div></li>`).join("")
    : `<li class="empty">Kisi ka kuch baaki nahi</li>`;
}

// ---------- Wiring ----------

$("mic").addEventListener("click", listen);
$("yes").addEventListener("click", () => say("haan"));
$("no").addEventListener("click", () => say("nahi"));
$("typed").addEventListener("submit", (e) => { e.preventDefault(); const t = $("text").value.trim(); if (t) { $("text").value = ""; say(t); } });
document.querySelectorAll(".say").forEach((b) => b.addEventListener("click", () => say(b.textContent)));
$("dues").addEventListener("click", (e) => { const p = e.target.dataset && e.target.dataset.remind; if (p) { e.preventDefault(); say(`${p} ko yaad dilao`); } });
$("lang").textContent = lang === "hi-IN" ? "हिंदी" : "EN-IN";
$("lang").addEventListener("click", () => { lang = lang === "en-IN" ? "hi-IN" : "en-IN"; localStorage.setItem("bk.lang", lang); $("lang").textContent = lang === "hi-IN" ? "हिंदी" : "EN-IN"; });
document.addEventListener("keydown", (e) => { if (e.code === "Space" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); listen(); } });
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
refresh();
