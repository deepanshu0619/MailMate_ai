# MailMate AI

An AI-powered email response assistant for Gmail. This repository contains the **Chrome Extension** and a minimal **Node.js/Express backend**.

> The extension will **never** automatically send emails. It only drafts responses for you to review and insert yourself.

> 📖 **Full project documentation:** [`../PROJECT_DOCUMENTATION.md`](../PROJECT_DOCUMENTATION.md)
> — architecture, every file explained, end-to-end data flow, prompt design, security model,
> API contracts, 57 viva Q&As, and a complete run guide.

## How to run it (4 steps)

**Prerequisites:** Chrome 88+, **Node.js 18+** (`node -v`), and an [OpenRouter](https://openrouter.ai/keys) API key.

```bash
# 1. Install backend dependencies
cd server
npm install

# 2. Create the .env file and paste your OpenRouter key into AI_API_KEY
copy .env.example .env          # Windows CMD   (macOS/Linux: cp .env.example .env)

# 3. Start the backend — leave this terminal running
npm run dev
# expect: [MailMate AI] Backend running on http://localhost:3001
```

Then in Chrome:

4. Go to **`chrome://extensions`** → enable **Developer mode** → **Load unpacked** → select the
   **`mailmate-ai/extension`** folder (the one containing `manifest.json`, **not** `mailmate-ai`).

5. Open <https://mail.google.com/>, **open a message**, click the **MailMate AI** toolbar icon,
   choose a **Tone** and **Response length**, and press **✨ Generate Reply**.

**Verify it works before opening Chrome:**

```bash
curl http://localhost:3001/api/health
# {"success":true,"message":"MailMate AI backend is running"}

npm test
# 25 pass, 0 fail
```

**Switching model/provider** — edit `AI_MODEL` / `AI_BASE_URL` in `server/.env`. Any
OpenAI-compatible endpoint works. No code changes.

**Stopping it** — `Ctrl + C` in the terminal running `npm run dev`; click **✕** to close the panel.

## Status

- [x] Chrome Extension shell (Manifest V3)
- [x] Gmail page detection (content.js -> background.js -> popup.js)
- [x] Email thread extraction (Gmail DOM -> emailParser.js)
- [x] Tone / length selection UI (defaults: professional, medium; saved locally via `chrome.storage.local` and restored on open)
- [x] Source switcher: Auto fetch (Gmail) / Manual input (paste any email)
- [x] Reply-to message picker for multi-message threads
- [x] In-page draggable panel + "MM" bubble (not a browser-action popup)
- [x] Two themes (default + neo-brutalist) and an optional WebGL animated background
- [x] Backend shell (Express, health endpoint)
- [x] AI response generation (OpenRouter via backend)
- [x] Edit, copy, regenerate the draft
- [x] Insert into Gmail's compose box (user presses Send)
- [ ] Intent picker UI in the popup (backend supports all 11 intents; the popup currently sends `ai_decide`)
- [ ] Streaming responses
- [ ] Replace DOM scraping with the official Gmail API

## Project structure

```
mailmate-ai/
├── extension/                 # Chrome extension (load this folder unpacked)
│   ├── manifest.json          # MV3 manifest
│   ├── background.js          # Service worker (status + conversation relay)
│   ├── content.js             # Injects into Gmail, answers status/conversation requests
│   ├── popup.html             # Extension popup UI
│   ├── popup.js               # Popup logic (generation, regenerate, copy)
│   ├── popup.css              # Popup styles
│   ├── services/
│   │   └── api.js             # Client for the local backend (popup -> localhost:3001)
│   ├── utils/
│   │   └── emailParser.js     # Gmail DOM -> conversation parser (all DOM logic here)
│   └── icons/                 # Extension icons (16/32/48/128)
├── server/                    # Node.js + Express backend
│   ├── server.js              # App entry, middleware setup
│   ├── package.json
│   ├── .env                   # Local config (gitignored)
│   ├── .env.example           # Documented config template
│   ├── routes/                # Express routers
│   ├── controllers/           # Request handlers
│   ├── services/              # intents (shared), promptService, aiService (OpenRouter)
│   ├── middleware/            # errorHandler, notFoundHandler
│   ├── utils/                 # asyncHandler, validation
│   └── tests/                 # node --test suite
├── INTENTS.md                 # Single table for intent values (frontend + backend)
└── README.md
```

## How to load the extension

1. Open Chrome and go to `chrome://extensions/`.
2. Toggle **Developer mode** (top-right corner).
3. Click **Load unpacked**.
4. Select the `mailmate-ai/extension` folder (the one containing `manifest.json`).
5. The **MailMate AI** card should appear with no errors.

## How to test the MVP

> Requires the backend to be running (see [How to run it](#how-to-run-it-4-steps)) with an `AI_API_KEY` set in `server/.env`.

1. Open `https://mail.google.com/` in a tab and sign in to Gmail.
2. Open a conversation and click a message, then click the **MailMate AI** icon in the toolbar (or the floating **"MM"** bubble on the right edge). An in-page panel opens and:
   - Shows a green **"Gmail detected ✓"** banner when the active tab is Gmail.
   - Shows **"Please open Gmail to use MailMate AI."** when the active tab is not Gmail, with **Generate Reply** disabled.
3. On Gmail, the preview shows the **sender**, **subject**, a **thread message count**, a **Reply to** picker (when the thread has 2+ messages), and a **snippet** extracted from the DOM.
4. Pick a **source** (Auto fetch / Manual input), a **tone**, and a **length**, then click **✨ Generate Reply**. The panel sends the extracted conversation to the backend, which builds a prompt and calls the AI provider. Your last selected **tone** and **length** are saved locally via `chrome.storage.local` and restored the next time you open the panel.
5. The generated reply appears in an **editable text box**. Use **Regenerate** for a new draft from the same email context and selections, **Copy** to copy the (edited) text, **Insert into Gmail** to type it into the reply box, or **✕** to dismiss. **You still press Send yourself.**
6. If the backend is down, the panel shows a readable error ("Could not reach the backend..."). If the AI provider key is missing, the backend returns HTTP 503 and the panel shows "The AI service is not configured..."

> Detection flow: the Gmail page runs `content.js`, which announces itself to `background.js`. When the popup opens, `popup.js` asks `background.js` for the active tab's status; the background verifies the tab URL and pings the content script before replying. Conversation data is fetched the same way (popup -> background -> content script -> `emailParser.js`).

## Email extraction

`emailParser.js` parses the Gmail thread DOM into this structure (no email data is ever stored):

```
{
  subject: "...",
  messages: [
    { sender: "...", body: "...", timestamp: "..." }   // oldest -> newest
  ],
  latestMessage: { sender: "...", body: "..." }
}
```

It attempts to:

- Reconstruct the conversation from every rendered message in the thread (`.adn` blocks).
- Strip quoted/replied content from each message body so `latestMessage.body` is the *new* content.
- Deduplicate messages whose normalized text repeats.
- Remove Gmail UI/ad elements and standard Gmail signatures.
- Lift quoted history (`On ..., <name> wrote:`) into earlier messages when the DOM only renders one message.

### Known limitations (DOM-based)

- Gmail's DOM is not an official API and can change without notice.
- Thread history is limited to what Gmail renders; collapsed/older messages may be missing.
- Custom (non-Gmail) signature blocks, arbitrary "Sent from" styles, and quoted content nested in forwarded plain-text messages cannot always be separated reliably.
- Sender/timestamp extraction relies on Gmail header classes (`.gD`, `.g3`, `.gF.gL`) and falls back gracefully when they change.
- Only the active/opened message thread is parsed, and parsing happens on demand (when the popup opens).

The architecture keeps all Gmail DOM logic inside `emailParser.js`, so it can later be swapped for a Gmail API-based implementation (e.g. `gmail.users.messages.get`) without touching the popup or background.

## Backend

A minimal Express API that turns a Gmail conversation into an AI-generated reply. The AI key never leaves the server.

### Install dependencies

```bash
cd server
npm install
```

### Configure

```bash
cp .env.example .env
# edit .env if needed (PORT, CORS_ORIGINS, AI_API_KEY, AI_MODEL, AI_BASE_URL)
```

`CORS_ORIGINS` is a comma-separated allow-list. For personal local use you can leave it empty (reflects any origin, e.g. the Chrome extension). To restrict access, list the origins you trust (e.g. `chrome-extension://<extension-id>`).

The backend uses **OpenRouter** (OpenAI-compatible chat completions) by default:

- `AI_API_KEY` — your OpenRouter API key (required; never ships in the extension).
- `AI_MODEL` — e.g. `openai/gpt-4o-mini` (default).
- `AI_BASE_URL` — optional override for the completions endpoint.

### Start the server

```bash
npm run dev     # development (auto-restart on change)
npm start       # production
```

### Verify

```bash
curl http://localhost:3001/api/health
# {"success":true,"message":"MailMate AI backend is running"}
```

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/generate-reply` | Validate the email payload, build a prompt, and return `{ success, reply }` |
| GET | `/api/*` | 404 JSON for unknown routes |

### `POST /api/generate-reply`

Request body:

```json
{
  "email": { "sender": "...", "subject": "...", "body": "..." },
  "conversation": {
    "subject": "...",
    "messages": [ { "sender": "...", "body": "...", "timestamp": "..." } ],
    "latestMessage": { "sender": "...", "body": "..." }
  },
  "intent": "ai_decide",
  "tone": "professional",
  "length": "medium",
  "customInstruction": ""
}
```

`intent` uses the shared canonical values — see [INTENTS.md](INTENTS.md) for the single table that keeps frontend chips and backend validation in sync. `customInstruction` is only meaningful when `intent` is `custom`.

The controller validates the payload (`utils/validation.js`), builds a prompt (`services/promptService.js`) that encodes the intent/tone/length plus safety rules, and calls `services/aiService.js`. The AI key stays server-side; the extension never receives or sends it.

### Security middleware

- `helmet` — security headers (CSP, HSTS, X-Frame-Options, etc.)
- `express-rate-limit` — 100 requests / 15 min per IP
- `cors` — configurable origin allow-list
- Centralized 404 + error handlers; errors are logged server-side, generic (or explicitly safe) messages returned to clients
- No email data is stored anywhere

## Verifying the pieces

- **Service worker:** on `chrome://extensions/`, click **service worker** under the MailMate AI card. The console should show `[MailMate AI] Installed.` (may require the extension to reload once after install).
- **Icons:** confirm the puzzle-piece icon is replaced by the MailMate AI icon on the card and toolbar. If a broken-image icon shows, the `icons/` PNG files are missing or corrupt.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Manifest file is missing or unreadable" | Make sure you selected `mailmate-ai/extension`, not the `mailmate-ai` root. |
| Errors in the extensions page | Click the **Errors** link on the MailMate AI card and check the service worker / content script logs. |
| Popup always says "Please open Gmail..." on a Gmail tab | The content script may not have injected yet (e.g. Gmail opened before install). Reload the Gmail tab once. |
| Preview shows "No email open" on a Gmail tab | No message is open in the thread view. Click an email first, then reopen the popup. |
| `Error: listen EADDRINUSE` | Port 3001 is taken. Change `PORT` in `server/.env`. |
| "Could not reach the backend" | The Express server isn't running, or `PORT` in `server/.env` isn't 3001 (the extension calls `http://localhost:3001`). |
| "The AI service is not configured..." (HTTP 503) | Set `AI_API_KEY` in `server/.env` and restart the server. |
| "The AI service could not complete the request." (HTTP 502) | The AI provider returned an error (check your key/quota, or `AI_MODEL`). |

## Roadmap

1. Wire up the **intent selector** in the popup — the backend already supports all 11 intents (see [INTENTS.md](INTENTS.md)) and is fully tested; the popup currently sends `ai_decide`.
2. **Streaming** responses so the draft appears token by token, with a Stop button.
3. Replace DOM scraping with the **official Gmail API** (`gmail.users.messages.get` + `gmail.users.drafts.create`) — all DOM logic is already isolated in `utils/emailParser.js`, so only that one file changes.
4. Add a shared-token auth header so the backend can be hosted instead of run locally.

See `../PROJECT_DOCUMENTATION.md` §19 for the full roadmap.
