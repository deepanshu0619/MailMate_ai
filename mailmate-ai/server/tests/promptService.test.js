"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  INTENTS,
  TONES,
  LENGTHS,
  normalizeIntent,
  buildSystemPrompt,
  buildUserPrompt,
  buildReplyPrompt,
  formatEmailContext
} = require("../services/promptService");

test("all canonical intents, tones, and lengths are defined", () => {
  const expectedIntents = [
    "accept",
    "decline",
    "ask_clarification",
    "request_information",
    "follow_up",
    "thank",
    "apologize",
    "confirm",
    "inform",
    "custom",
    "ai_decide"
  ];
  expectedIntents.forEach((intent) => {
    assert.ok(INTENTS[intent], "missing intent: " + intent);
    assert.ok(INTENTS[intent].directive.length > 0, "missing directive: " + intent);
  });

  assert.deepEqual(Object.keys(TONES).sort(), ["casual", "concise", "formal", "friendly", "professional"].sort());
  assert.deepEqual(Object.keys(LENGTHS).sort(), ["detailed", "medium", "short"].sort());
});

test("normalizeIntent maps extension-style aliases", () => {
  assert.equal(normalizeIntent("accept"), "accept");
  assert.equal(normalizeIntent("ACCEPT"), "accept");
  assert.equal(normalizeIntent("Ask Clarification"), "ask_clarification");
  assert.equal(normalizeIntent("request information"), "request_information");
  assert.equal(normalizeIntent("follow up"), "follow_up");
  assert.equal(normalizeIntent("let ai decide"), "ai_decide");
  assert.equal(normalizeIntent("ai decide"), "ai_decide");
  assert.equal(normalizeIntent("ask_clarification"), "ask_clarification");
  assert.equal(normalizeIntent("request_information"), "request_information");
  assert.equal(normalizeIntent("bogus"), null);
  assert.equal(normalizeIntent(""), null);
  assert.equal(normalizeIntent(null), null);
});

test("buildSystemPrompt encodes the required rules", () => {
  const prompt = buildSystemPrompt();
  assert.ok(prompt.includes("Never invent"));
  assert.ok(prompt.includes("subject"));
  assert.ok(prompt.includes("email response"));
  assert.ok(!prompt.includes("{{"));
  assert.ok(!prompt.includes("${"));
});

test("buildReplyPrompt returns system and user prompts with email context", () => {
  const result = buildReplyPrompt({
    email: { sender: "Sarah Johnson", subject: "Re: Proposal", body: "Can you review this by Friday?" },
    intent: "accept",
    tone: "professional",
    length: "medium"
  });
  assert.ok(result.systemPrompt.length > 0);
  assert.ok(result.userPrompt.includes("Can you review this by Friday?"));
  assert.ok(result.userPrompt.includes("Sarah Johnson"));
  assert.ok(result.userPrompt.includes("accept", "intent directive missing"));
});

test("buildReplyPrompt includes full conversation context", () => {
  const result = buildReplyPrompt({
    conversation: {
      subject: "Project status",
      messages: [
        { sender: "Alice", body: "First message", timestamp: "Mon" },
        { sender: "Bob", body: "Second message", timestamp: "Tue" }
      ],
      latestMessage: { sender: "Bob", body: "Second message" }
    },
    intent: "thank",
    tone: "friendly",
    length: "short"
  });
  assert.ok(result.userPrompt.includes("First message"));
  assert.ok(result.userPrompt.includes("Second message"));
  assert.ok(result.userPrompt.includes("oldest first"));
});

test("ai_decide instructs strategy selection", () => {
  const result = buildReplyPrompt({
    email: { body: "Just checking in." },
    intent: "ai_decide",
    tone: "formal",
    length: "detailed"
  });
  assert.ok(/choose the most appropriate response strategy/i.test(result.userPrompt));
});

test("buildReplyPrompt embeds the selected tone and length directives", () => {
  const result = buildReplyPrompt({
    email: { body: "Are you free tomorrow?" },
    intent: "accept",
    tone: "concise",
    length: "short"
  });
  assert.ok(result.userPrompt.includes("Write concisely and directly"));
  assert.ok(result.userPrompt.includes("2-3 sentences"));
  assert.ok(result.userPrompt.includes("Tone:"));
  assert.ok(result.userPrompt.includes("Length:"));
});

test("custom instruction is embedded", () => {
  const result = buildReplyPrompt({
    email: { body: "Can you help?" },
    intent: "custom",
    tone: "concise",
    length: "short",
    customInstruction: "Mention invoice 1042."
  });
  assert.ok(result.userPrompt.includes("Mention invoice 1042."));
});

test("buildReplyPrompt throws on unknown values", () => {
  const base = { email: { body: "x" }, tone: "professional", length: "short" };
  assert.throws(() => buildReplyPrompt({ ...base, intent: "bogus" }));
  assert.throws(() => buildReplyPrompt({ ...base, intent: "accept", tone: "bogus" }));
  assert.throws(() => buildReplyPrompt({ ...base, intent: "accept", length: "bogus" }));
});

test("formatEmailContext falls back to email when no conversation", () => {
  const text = formatEmailContext({ sender: "A", subject: "S", body: "Body text" }, null);
  assert.ok(text.includes("From: A"));
  assert.ok(text.includes("Subject: S"));
  assert.ok(text.includes("Body text"));
});
