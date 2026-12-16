# MailMate AI — Response Intents

Single shared reference for intent values. **Frontend and backend must use the exact same values.**

| # | Label (UI) | Value (`intent` field) | Icon |
| --- | --- | --- | --- |
| 1 | Accept | `accept` | ✔ |
| 2 | Decline | `decline` | ✖ |
| 3 | Ask Clarification | `ask_clarification` | ❓ |
| 4 | Request Information | `request_information` | ℹ️ |
| 5 | Follow Up | `follow_up` | ↪ |
| 6 | Thank | `thank` | 🙏 |
| 7 | Apologize | `apologize` | 🙇 |
| 8 | Confirm | `confirm` | ✅ |
| 9 | Inform | `inform` | 💬 |
| 10 | Custom | `custom` | ✏️ |
| 11 | Let AI Decide | `ai_decide` | ✨ |

## Where each value lives

| Layer | Location |
| --- | --- |
| Frontend chip `data-value` and default state | `extension/popup.html`, `extension/popup.js` |
| Backend canonical list + directives | `server/services/intents.js` (`INTENT_VALUES`) |
| Backend validation error message | `server/utils/validation.js` (derived from `INTENT_VALUES`) |
| Backend tests | `server/tests/promptService.test.js`, `server/tests/validation.test.js` |

## Rules

- The `intent` field sent to `POST /api/generate-reply` **must** be one of the values in the table above.
- Only **one** intent can be selected at a time (radio-group behavior in the popup).
- `custom` shows the "Tell AI how you want to respond..." input; its text is sent as `customInstruction` and only included in the prompt when the intent is `custom`.
- `ai_decide` (Let AI Decide) never requires a custom instruction.
- The backend also accepts legacy aliases (`"ask clarification"`, `"clarification"`, `"request information"`, `"information"`, `"let ai decide"`, `"ai decide"`, `"follow up"`, `"followup"`) via `normalizeIntent` for backward compatibility, but new clients should send the canonical values.

## How to change an intent value

If a value ever needs to change, update **all** of these together:

1. `extension/popup.html` — chip `data-value`.
2. `extension/popup.js` — the matching `state` default if it is the default intent.
3. `server/services/intents.js` — the `value` in the `INTENTS` list.
4. `server/tests/*` — any test that asserts on the value.
5. This table.
