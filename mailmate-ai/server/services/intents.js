"use strict";

// Single source of truth for response intents.
// Values MUST stay in sync with the frontend chip data-values in
// extension/popup.html and extension/popup.js (see INTENTS.md at the repo root).

const INTENTS = [
  {
    value: "accept",
    label: "Accept",
    directive:
      "The user wants to ACCEPT. Acknowledge the request, proposal, or offer and agree to it. Confirm next steps only if they are stated in the email; otherwise keep the acceptance simple and positive. Do not add new terms or commitments."
  },
  {
    value: "decline",
    label: "Decline",
    directive:
      "The user wants to DECLINE. Decline politely and clearly without over-explaining. Do not invent a reason that is not in the email; if no reason is given, keep the decline brief and gracious."
  },
  {
    value: "ask_clarification",
    label: "Ask Clarification",
    directive:
      "The user wants to ASK FOR CLARIFICATION. Identify the genuinely unclear or ambiguous points in the email and ask specific, concise questions about them. Do not guess or assume answers."
  },
  {
    value: "request_information",
    label: "Request Information",
    directive:
      "The user wants to REQUEST INFORMATION. Ask for the specific details or information that are referenced or needed but missing from the email. Keep the questions focused and few."
  },
  {
    value: "follow_up",
    label: "Follow Up",
    directive:
      "The user wants to FOLLOW UP. Politely reference the earlier message or topic and nudge for an update. Do not invent new deadlines or urgency beyond what the email implies."
  },
  {
    value: "thank",
    label: "Thank",
    directive:
      "The user wants to THANK. Express genuine, context-appropriate gratitude and reference what is being thanked for."
  },
  {
    value: "apologize",
    label: "Apologize",
    directive:
      "The user wants to APOLOGIZE. Acknowledge the specific issue raised in the email, express regret, and offer a concrete remedy only if the email supports one. Do not admit fault on matters that were not raised."
  },
  {
    value: "confirm",
    label: "Confirm",
    directive:
      "The user wants to CONFIRM. Confirm the details, facts, or arrangements that appear in the email. Restate only what is present; do not add or assume new facts."
  },
  {
    value: "inform",
    label: "Inform",
    directive:
      "The user wants to INFORM. Share the relevant update or information that the email context supports. Do not state anything that is not supported by the provided content."
  },
  {
    value: "custom",
    label: "Custom",
    directive:
      "The user provided their own instruction. Follow it precisely while keeping the response appropriate for the email. If the instruction is generic, write a normal, useful reply to the email."
  },
  {
    value: "ai_decide",
    label: "Let AI Decide",
    directive:
      "The user let you DECIDE. First analyze the email and choose the most appropriate response strategy (for example: accept, decline, ask a question, thank, apologize, confirm, or inform) based on its content and tone. Then write the reply using that strategy. The final output must still be only the email response text."
  }
];

const INTENT_VALUES = INTENTS.map((intent) => intent.value);

const INTENT_MAP = Object.fromEntries(INTENTS.map((intent) => [intent.value, intent]));

// Legacy/alias spellings accepted for backward compatibility with older
// clients. The canonical value is INTENT_VALUES; new clients send it directly.
const INTENT_ALIASES = {
  accept: "accept",
  decline: "decline",
  ask_clarification: "ask_clarification",
  clarification: "ask_clarification",
  "ask clarification": "ask_clarification",
  request_information: "request_information",
  information: "request_information",
  "request information": "request_information",
  follow_up: "follow_up",
  "follow up": "follow_up",
  followup: "follow_up",
  thank: "thank",
  apologize: "apologize",
  confirm: "confirm",
  inform: "inform",
  custom: "custom",
  ai_decide: "ai_decide",
  "let ai decide": "ai_decide",
  "ai decide": "ai_decide"
};

function normalizeIntent(value) {
  const key = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  return INTENT_ALIASES[key] || null;
}

function getIntent(value) {
  return INTENT_MAP[value] || null;
}

module.exports = {
  INTENTS,
  INTENT_VALUES,
  INTENT_MAP,
  INTENT_ALIASES,
  normalizeIntent,
  getIntent
};
