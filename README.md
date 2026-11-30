# Bol Khata · बोल खाता

**A khata you speak to.** Small Indian traders take orders on the phone all day, in Hindi and Hinglish, and write the khata at night from memory, if at all. With Bol Khata the trader just says the order out loud. It fills the entry, checks the name and the maths, reads it back, and saves only when he says **"haan"**.

Team **Code Rebels** · Scaler x Wispr Flow, *India Runs on Voice* · Theme: **Livelihoods and small business**

> "Sharma ji ko 40 drum, 1,400 ka ek, kal Eicher se bhejna, aadha udhaar"
> → *"Sharma ji, 40 drum, 1,400 ka ek, total 56,000, 28,000 udhaar, kal Eicher se. Sahi hai?"* → "haan" → **Likh liya.**

## Run it (one command, no keys)

```sh
docker compose up --build
```

Open **http://localhost:3000** in Chrome, allow the microphone, tap the mic and speak. No `.env` and no API keys are needed: live speech uses the browser's own speech recognition and speech output.

Without Docker: `node server.js` (Node 20+, no dependencies). Tests: `npm test`.

## The voice flow

1. **Speak the order** right after the call: party, quantity, rate, truck, day, credit. Hindi, Hinglish or English, in Latin or Devanagari script.
2. **It fills the entry**: party, item, quantity, unit, rate, total, cash, udhaar, transport, delivery day. Spoken numbers are understood: *dedh sau* = 150, *dhai hazaar* = 2,500, *saadhe teen* = 3.5, lakh.
3. **It checks before saving, and never guesses**:
   - The party is matched by sound against the trader's own list ("Sarma" is Sharma ji). If two names are close, it asks: *"Sharma ji ya Verma ji?"* An unknown name is asked about and added after a yes.
   - The truck is matched the same way, so the speech-to-text error from real calls, *"Aishwarya"*, becomes **Eicher**. The card shows what was heard in small grey text.
   - The maths is its own: 40 x 1,400 = 56,000. A wrong total said out loud is caught: *"40 x 1,400 to 56,000 hota hai, 50,000 nahi."*
   - Anything missing is asked for, one field at a time: *"Rate kitna tha?"*
4. **It reads the entry back aloud** and listens again, hands free. *"haan"* saves it. A correction like *"nahi, 45 drum"* changes only that field and re-reads only the change.
5. **Corrections are remembered**: a misheard name that was corrected is learned as an alias, so it is right next time.
6. **Dues and reminders**: *"Sharma ji ka kitna baaki hai?"* → *"28,000 baaki hai, 3 din se. WhatsApp pe yaad dilaun?"* → *"haan"* opens a polite Hindi WhatsApp reminder, sent by the trader himself.
7. **Promises**: *"Sharma ji ne parso dene bola"* saves the date and shows it with the dues.
8. **End of day**: *"Aaj ka hisaab"* speaks today's sales, cash, new udhaar and total owed. *"Pichla wala hatao"* removes the last entry (kept in the log, never deleted).

Too noisy to speak? The same flow works typed, from the "Likh ke boliye" box.

## How it is built

| Part | File | What it does |
|---|---|---|
| Order parser | `src/parser.js` | Hinglish tokens, spoken numbers, fields, sound-alike name matching, checks, read-back |
| Devanagari | `src/translit.js` | Spells Hindi script out in Latin letters so the same parser reads both |
| Conversation | `src/dialog.js` | One turn at a time: order, yes, correction, question, dues, reminder, promise, summary, undo |
| Khata | `src/store.js` | JSON file on a Docker volume, atomic writes, every entry keeps its transcript, an audit log |
| Server | `server.js` | Node `http`, no dependencies, `/api/say`, `/api/khata` |
| App | `public/` | Big mic, live words, entry card, Haan/Nahi, dues with WhatsApp, today's totals |

The parsing and checks are deterministic code, not a model: the same words always give the same entry, so a trader can trust the numbers.

**Optional:** `/api/transcribe` transcribes a forwarded call recording with Sarvam (Indian-language speech to text). Set `SARVAM_API_KEY` in `.env` (see `.env.example`); without it the route answers *"key not set"* and everything else works.
