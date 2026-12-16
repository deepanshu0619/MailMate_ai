"use strict";

const { normalizeIntent } = require("../services/promptService");
const { INTENT_VALUES } = require("../services/intents");

const VALID_TONES = ["professional", "friendly", "casual", "formal", "concise"];
const VALID_LENGTHS = ["short", "medium", "detailed"];

const EMAIL_HINT_RE =
  /\b(hi|hello|dear|hey|thanks|thank you|regards|sincerely|best|please|kindly|could you|would you|looking forward|attached|invoice|order|booking|appointment|meeting|update|question|confirm|reply|respond|availability|schedule|deadline|regarding|feedback|request|info|needful)\b/i;

function isLikelyEmailContent(text) {
  const value = String(text || "").trim();
  if (value.length < 15) return false;
  const words = value.split(/\s+/).filter(Boolean).length;
  if (words < 2) return false;
  if (/[.!?]/.test(value)) return true;
  const hints = (value.match(EMAIL_HINT_RE) || []).length;
  if (hints >= 2) return true;
  return hints >= 1 && words >= 4;
}

function validateGenerateReply(body) {
  const errors = [];
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};

  const intent = normalizeIntent(input.intent);
  if (!intent) {
    errors.push("intent must be one of: " + INTENT_VALUES.join(", "));
  }

  if (!VALID_TONES.includes(input.tone)) {
    errors.push("tone must be one of: professional, friendly, casual, formal, concise");
  }

  if (!VALID_LENGTHS.includes(input.length)) {
    errors.push("length must be one of: short, medium, detailed");
  }

  const email = input.email;
  const conversation = input.conversation;

  if (email !== undefined && (typeof email !== "object" || email === null || Array.isArray(email))) {
    errors.push("email must be an object");
  } else if (email) {
    if (email.sender !== undefined && typeof email.sender !== "string") errors.push("email.sender must be a string");
    if (email.subject !== undefined && typeof email.subject !== "string") errors.push("email.subject must be a string");
    if (typeof email.body !== "string" || !String(email.body).trim()) errors.push("email.body must be a non-empty string");
  }

  if (conversation !== undefined && (typeof conversation !== "object" || conversation === null || Array.isArray(conversation))) {
    errors.push("conversation must be an object");
  } else if (conversation) {
    if (conversation.subject !== undefined && typeof conversation.subject !== "string") {
      errors.push("conversation.subject must be a string");
    }
    if (conversation.messages !== undefined && !Array.isArray(conversation.messages)) {
      errors.push("conversation.messages must be an array");
    }
    if (
      conversation.latestMessage !== undefined &&
      (typeof conversation.latestMessage !== "object" ||
        conversation.latestMessage === null ||
        Array.isArray(conversation.latestMessage))
    ) {
      errors.push("conversation.latestMessage must be an object");
    }
  }

  if (!email && !conversation) {
    errors.push("email or conversation is required");
  }

  const isManualSubmission = email && !conversation;
  if (
    isManualSubmission &&
    typeof email.body === "string" &&
    String(email.body).trim() &&
    !isLikelyEmailContent(email.body)
  ) {
    errors.push("email.body does not look like an email message to reply to.");
  }

  let customInstruction = "";
  if (input.customInstruction !== undefined) {
    if (typeof input.customInstruction !== "string") {
      errors.push("customInstruction must be a string");
    } else {
      customInstruction = input.customInstruction.trim();
    }
  }

  return {
    data: {
      email: email && typeof email === "object" && !Array.isArray(email) ? email : null,
      conversation: conversation && typeof conversation === "object" && !Array.isArray(conversation) ? conversation : null,
      intent,
      tone: input.tone,
      length: input.length,
      customInstruction
    },
    errors
  };
}

module.exports = { validateGenerateReply, isLikelyEmailContent, VALID_TONES, VALID_LENGTHS };
