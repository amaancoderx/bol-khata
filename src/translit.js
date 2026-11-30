// Speech-to-text in Hindi often returns Devanagari ("शर्मा जी को 40 ड्रम"). The khata works in Latin letters, so
// Devanagari is spelled out the way a trader would type it ("sharma ji ko 40 drm"). Rough, but enough to match
// names by sound and to read numbers and the trader's usual words.

"use strict";

const CONSONANTS = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f", "ळ": "l",
};
const VOWELS = { "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o" };
const MATRAS = { "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o" };
const DIGITS = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
const VIRAMA = "्";
const NUKTA = "़";

// Common words whose spoken spelling differs from a letter-by-letter one.
const WORDS = { "हाँ": "haan", "हां": "haan", "नहीं": "nahi", "उधार": "udhaar", "बाकी": "baaki", "बाक़ी": "baaki", "हज़ार": "hazaar", "हजार": "hazaar", "सौ": "sau", "लाख": "lakh", "डेढ़": "dedh", "ढाई": "dhai", "साढ़े": "saadhe", "आधा": "aadha", "पूरा": "poora", "कल": "kal", "परसों": "parso", "आज": "aaj", "का": "ka", "के": "ke", "की": "ki", "को": "ko", "से": "se", "जी": "ji", "एक": "ek", "दो": "do", "तीन": "teen", "चार": "chaar", "पांच": "paanch", "पाँच": "paanch", "दस": "das", "बीस": "bees", "पचास": "pachaas", "भेजना": "bhejna", "भेजो": "bhejo", "हिसाब": "hisaab", "कितना": "kitna", "पिछला": "pichla", "हटाओ": "hatao", "याद": "yaad", "दिलाओ": "dilao" };

function word(w) {
  if (WORDS[w]) return WORDS[w];
  let out = "";
  const chars = [...w];
  for (let i = 0; i < chars.length; i++) {
    let c = chars[i];
    if (chars[i + 1] === NUKTA) { c += NUKTA; i++; }
    if (DIGITS[c]) { out += DIGITS[c]; continue; }
    if (VOWELS[c]) { out += VOWELS[c]; continue; }
    if (MATRAS[c]) { out += MATRAS[c]; continue; }
    if (c === "ं" || c === "ँ") { out += "n"; continue; }
    if (c === "ः") { out += "h"; continue; }
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const next = chars[i + 1];
      const last = i === chars.length - 1;
      // A consonant carries an "a" unless a matra or virama follows, or it ends the word (schwa deletion).
      if (next !== VIRAMA && !MATRAS[next] && next !== NUKTA && !last) out += "a";
      continue;
    }
    if (c === VIRAMA) continue;
    out += c;
  }
  return out;
}

/** Devanagari in any text becomes Latin; everything else is left as it is. */
function translit(text) {
  if (!/[ऀ-ॿ]/.test(text)) return text;
  return text.replace(/[ऀ-ॿ]+/g, (w) => word(w));
}

module.exports = { translit };
