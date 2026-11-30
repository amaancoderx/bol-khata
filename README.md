<div align="center">

<a href="#run-it-one-command-no-keys">
<img width="1500" alt="Bol Khata: a khata you speak to" src="docs/assets/banner.png" />
</a>

<br/>
<br/>

<div align="center">
    <strong>A khata you speak to. The trader says the order out loud, Bol Khata writes it, checks it, reads it back,<br/>and saves it only after he says "haan". Built for Indian traders: Hindi, Hinglish and English.</strong>
    <br />
    <br />
</div>

[![Demo video](https://img.shields.io/badge/demo-watch%20the%20video%20(1%3A58)-c8553d?style=flat-square&logo=youtube&logoColor=white)](https://youtu.be/p2YLIR54YhI)
[![Live demo](https://img.shields.io/badge/live-bol--khata--v5bi.onrender.com-157a42?style=flat-square&logo=render&logoColor=white)](https://bol-khata-v5bi.onrender.com)
[![Run locally](https://img.shields.io/badge/run-docker%20compose%20up-c8553d?style=flat-square&logo=docker&logoColor=white)](#run-it-one-command-no-keys)
[![No keys](https://img.shields.io/badge/API%20keys-none%20needed-c8553d?style=flat-square)](#run-it-one-command-no-keys)
[![Hackathon](https://img.shields.io/badge/Scaler%20x%20Wispr%20Flow-India%20Runs%20on%20Voice-24292f?style=flat-square)](#why-voice-comes-first)
[![Theme](https://img.shields.io/badge/theme-Livelihoods%20and%20small%20business-24292f?style=flat-square)](#who-it-is-for)
[![Tests](https://img.shields.io/badge/tests-8%20passing-157a42?style=flat-square)](#tests)
[![Languages](https://img.shields.io/badge/speaks-Hindi%20%7C%20Hinglish%20%7C%20English-157a42?style=flat-square)](#the-voice-flow)
[![Node](https://img.shields.io/badge/node-22%2C%20zero%20dependencies-3c873a?style=flat-square&logo=nodedotjs&logoColor=white)](server.js)

</div>

# Bol Khata (बोल खाता)

**[Watch the demo (1:58)](https://youtu.be/p2YLIR54YhI)** · **[Try it live](https://bol-khata-v5bi.onrender.com)** · **[Run it in 2 minutes, no keys](#run-it-one-command-no-keys)** · **[Pitch deck (PDF)](deck/Bol_Khata_Pitch_Deck_Code_Rebels.pdf)** · **[How it checks every entry](#how-it-checks-never-guesses)**

A small wholesale trader takes dozens of order calls a day, in Hindi or Hinglish, while serving customers at the counter. The party, quantity, rate, truck and udhaar are agreed in a 2 minute call, and the khata is written at night from memory, if at all. The wrong party gets billed, the wrong truck shows up, and udhaar slips away.

Bol Khata lets him say the order right after the call:

> **Trader:** "Sharma ji ko 40 drum, 1,400 ka ek, kal Eicher se bhejna, aadha udhaar."
> **Bol Khata:** "Sharma ji, 40 drum, 1,400 ka ek, total 56,000, 28,000 udhaar, kal Eicher se. Sahi hai?"
> **Trader:** "Nahi, 45 drum."
> **Bol Khata:** "45 drum, total 63,000, 31,500 udhaar. Sahi hai?"
> **Trader:** "Haan."
> **Bol Khata:** "Likh liya. Sharma ji ka ab 31,500 baaki hai."

Team **Code Rebels** (Hyderabad): Mohammed Amaan Khan, Nadeem Ahmad, Mohd Sufiyan Naveed.

## Table of contents

| | | |
|---|---|---|
| [Run it](#run-it-one-command-no-keys) | [The voice flow](#the-voice-flow) | [How it checks](#how-it-checks-never-guesses) |
| [Screens](#screens) | [Why voice comes first](#why-voice-comes-first) | [Who it is for](#who-it-is-for) |
| [How it is built](#how-it-is-built) | [What it depends on](#what-it-depends-on) | [Tests](#tests) |

## Run it (one command, no keys)

```sh
git clone https://github.com/amaancoderx/bol-khata.git
cd bol-khata
docker compose up --build
```

Live: **https://bol-khata-v5bi.onrender.com** (open in Chrome, allow the mic; the free server may take about 50 seconds to wake up the first time).

Locally: open **http://localhost:3000** in **Chrome**, allow the microphone, tap the mic and speak. Or press the space bar.

- No `.env` and no API keys are needed. Live speech uses the browser's own speech recognition, and the read-back uses the browser's own voice.
- Data is kept in a Docker volume, so the khata survives restarts.
- Without Docker: `node server.js` (Node 20 or newer, zero dependencies).
- Too noisy to speak? Every step also works typed, from the "Likh ke boliye" box, and the example chips under the mic run the demo in one tap.

## The voice flow

| Say | Bol Khata does |
|---|---|
| "Sharma ji ko 40 drum, 1,400 ka ek, kal Eicher se bhejna, aadha udhaar" | Fills party, quantity, rate, total, cash, udhaar, truck, day. Reads it back. Waits. |
| "Haan" | Saves it. Today's sales, cash and dues update. |
| "Nahi, 45 drum" | Changes only the quantity, recalculates, reads back only the change. |
| "Gupta ji ko 10 bag" | Asks only what is missing: "Rate kitna tha?" Then asks about the new party before adding him. |
| "Sharma ji ka kitna baaki hai?" | "Sharma ji ka 31,500 baaki hai, 3 din se. WhatsApp pe yaad dilaun?" |
| "Haan" | Opens a polite Hindi WhatsApp reminder, sent from the trader's own WhatsApp. |
| "Sharma ji ne parso dene bola" | Saves the promised date and shows it with his dues. |
| "Aaj ka hisaab" | Speaks today's orders, sales, cash, new udhaar and the total owed. |
| "Pichla wala hatao" | Removes the last entry. It stays in the log, it is never deleted. |

After every read-back the mic opens again by itself, so the whole conversation is hands free.

## How it checks (never guesses)

- **Spoken numbers:** *dedh sau* = 150, *dhai hazaar* = 2,500, *saadhe teen* = 3.5, *do sau pachaas* = 250, lakh and crore, and digits with Indian grouping.
- **Names by sound:** the party is matched against the trader's own list across Hindi and English spelling. "Sarma" is Sharma ji. If two names are close, it asks: *"Sharma ji ya Verma ji?"* An unknown name is asked about, never invented.
- **Misheard trucks:** in real trader calls, speech-to-text wrote "Eicher" as **"Aishwarya"**. Bol Khata matches it to the trader's own vehicles and shows what it heard in small text, so he can see why.
- **Its own maths:** 40 x 1,400 = 56,000, every time. A wrong total said out loud is caught: *"40 x 1,400 to 56,000 hota hai, 50,000 nahi. 56,000 likhoon?"*
- **Nothing missing is filled in:** a missing rate, quantity or party is asked for, one at a time, highlighted on the card.
- **Nothing is saved without a spoken yes.** Every entry keeps the words it was made from.
- **It learns:** a corrected name is remembered as an alias, so the same mishearing is right next time.
- **Hindi script too:** speech recognition in Hindi returns Devanagari (*"शर्मा जी को 20 बोरी"*); it is spelled out and read by the same rules.

The parsing, matching and maths are deterministic code, not a language model. The same words always give the same entry, and there is no per-entry AI cost.

## Screens

<div align="center">

| The read-back | It asks, never guesses | Dues and reminders |
|---|---|---|
| <img src="docs/assets/readback.png" width="260" alt="Read-back card" /> | <img src="docs/assets/asks.png" width="260" alt="Missing rate asked for" /> | <img src="docs/assets/dues.png" width="260" alt="Dues with WhatsApp reminder" /> |

</div>

Amber means "still needed", blue means "corrected from what was heard", purple are the numbers it read, green is money that is saved.

## Why voice comes first

The deal already happens by voice. A trader with a phone on his ear and a customer at the counter will never type "Sharma ji 40 drum 1400" into an app; if it needs typing, it does not get used. Saying it takes five seconds, so every order gets recorded, and the reminders go out in the same language his customers speak.

## Who it is for

Small wholesale and kirana traders in tier 2 and tier 3 towns (steel, tiles, cement, hardware, grocery) who take orders by phone and keep a paper khata or none. India has over 1 crore kirana stores and lakhs of wholesale traders; 1 percent of them is over a lakh shops. Their customers benefit too: the right goods, the right bill, the right truck.

## How it is built

```
Browser (Chrome)                              Server (Node, no dependencies)
 mic -> speech recognition (en-IN / hi-IN)     /api/say   -> dialog.js  -> parser.js + translit.js
 live words, entry card, Haan / Nahi             one turn: order, yes, correction, question,
 read-back with the browser's own voice          dues, reminder, promise, summary, undo
 dues, today's totals, WhatsApp link           /api/khata -> store.js (JSON on a Docker volume)
```

| File | What it does |
|---|---|
| [`src/parser.js`](src/parser.js) | Hinglish tokens, spoken numbers, order fields, sound-alike matching, checks, read-back text |
| [`src/translit.js`](src/translit.js) | Devanagari to Latin letters, so one parser reads both scripts |
| [`src/dialog.js`](src/dialog.js) | The conversation, one turn at a time; nothing saved without a yes |
| [`src/store.js`](src/store.js) | The khata: atomic JSON writes, transcripts, aliases, promises, an audit log |
| [`server.js`](server.js) | HTTP server and API, no dependencies |
| [`public/`](public) | The app: big mic, live words, entry card, dues, today's totals |

## What it depends on

| Dependency | Used for | Cost | If it gets costly or stops |
|---|---|---|---|
| Browser speech recognition | Live speech to text | Free | Sarvam or Bhashini speech-to-text through `/api/transcribe`; typing always works |
| Browser speech output | Reading entries back | Free, on device | Any Indian-language text-to-speech; the read-back is plain text |
| Sarvam speech-to-text (optional) | Forwarded call recordings | Per audio minute, off by default | Bhashini or on-device Whisper; without a key the route says "key not set" |
| WhatsApp click-to-chat | Dues reminders | Free, no API account | SMS link or a call |

Optional settings are listed in [`.env.example`](.env.example). The app starts and works without any of them.

## Tests

```sh
npm test
```

8 tests cover spoken numbers, a full order with a misheard truck, Hindi script, missing fields being asked for, a wrong total being caught, corrections changing only what they name, intents, and sound-alike names.

<div align="center">
<br/>
<strong>The deal already happens by voice. Bol Khata makes sure it also gets written down.</strong>
<br/><br/>
</div>
