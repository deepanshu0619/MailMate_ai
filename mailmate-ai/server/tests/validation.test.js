"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { validateGenerateReply } = require("../utils/validation");

test("accepts a valid email request", () => {
  const { data, errors } = validateGenerateReply({
    email: { sender: "A", subject: "S", body: "Hello, can we meet tomorrow?" },
    intent: "accept",
    tone: "professional",
    length: "short"
  });
  assert.deepEqual(errors, []);
  assert.equal(data.intent, "accept");
  assert.equal(data.tone, "professional");
  assert.equal(data.length, "short");
});

test("normalizes extension-style intents", () => {
  const { data, errors } = validateGenerateReply({
    email: { body: "Hello, can we meet tomorrow?" },
    intent: "let ai decide",
    tone: "friendly",
    length: "medium"
  });
  assert.deepEqual(errors, []);
  assert.equal(data.intent, "ai_decide");
});

test("accepts canonical frontend intent values directly", () => {
  const values = [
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
  for (const intent of values) {
    const { data, errors } = validateGenerateReply({
      email: { body: "Hello, can we meet tomorrow?" },
      intent,
      tone: "professional",
      length: "short"
    });
    assert.deepEqual(errors, [], "intent should be valid: " + intent);
    assert.equal(data.intent, intent);
  }
});

test("rejects an unknown intent", () => {
  const { errors } = validateGenerateReply({
    email: { body: "Hello, can we meet tomorrow?" },
    intent: "bogus",
    tone: "formal",
    length: "short"
  });
  assert.ok(errors.some((e) => e.includes("intent")));
});

test("accepts conversation-only context", () => {
  const { data, errors } = validateGenerateReply({
    conversation: {
      subject: "T",
      messages: [{ sender: "A", body: "B" }],
      latestMessage: { sender: "A", body: "B" }
    },
    intent: "thank",
    tone: "casual",
    length: "detailed"
  });
  assert.deepEqual(errors, []);
  assert.ok(data.conversation);
});

test("rejects invalid tone and length", () => {
  const { errors } = validateGenerateReply({
    email: { body: "Hello, can we meet tomorrow?" },
    intent: "accept",
    tone: "aggressive",
    length: "verylong"
  });
  assert.ok(errors.some((e) => e.includes("tone")));
  assert.ok(errors.some((e) => e.includes("length")));
});

test("rejects missing email body", () => {
  const { errors } = validateGenerateReply({
    email: { sender: "A" },
    intent: "accept",
    tone: "formal",
    length: "medium"
  });
  assert.ok(errors.some((e) => e.includes("email.body")));
});

test("rejects when neither email nor conversation is provided", () => {
  const { errors } = validateGenerateReply({ intent: "accept", tone: "formal", length: "short" });
  assert.ok(errors.some((e) => e.includes("email or conversation is required")));
});

test("trims customInstruction and allows empty", () => {
  const { data, errors } = validateGenerateReply({
    email: { body: "Hello, can we meet tomorrow?" },
    intent: "custom",
    tone: "concise",
    length: "short",
    customInstruction: "  keep it brief  "
  });
  assert.deepEqual(errors, []);
  assert.equal(data.customInstruction, "keep it brief");
});

test("rejects a manual email body that is not email-like", () => {
  const { errors } = validateGenerateReply({
    email: { body: "write me a poem about the sea" },
    intent: "ai_decide",
    tone: "friendly",
    length: "short"
  });
  assert.ok(errors.some((e) => e.includes("does not look like an email")));
});

test("accepts a manual email body that is email-like", () => {
  const { data, errors } = validateGenerateReply({
    email: { body: "Hi, do you have time for a quick call on Monday?" },
    intent: "ai_decide",
    tone: "friendly",
    length: "short"
  });
  assert.deepEqual(errors, []);
  assert.ok(data.email);
});

test("rejects a non-email manual body that contains the word 'to'", () => {
  const { errors } = validateGenerateReply({
    email: { body: "this is my acctual conntent write a code to print array correct this semtemce in python" },
    intent: "ai_decide",
    tone: "friendly",
    length: "short"
  });
  assert.ok(errors.some((e) => e.includes("does not look like an email")));
});

test("rejects a non-email manual body that is a coding request", () => {
  const { errors } = validateGenerateReply({
    email: { body: "write a python program to sort a list of numbers" },
    intent: "ai_decide",
    tone: "friendly",
    length: "short"
  });
  assert.ok(errors.some((e) => e.includes("does not look like an email")));
});

test("accepts a short email-like manual body without punctuation", () => {
  const { data, errors } = validateGenerateReply({
    email: { body: "please let me know about the invoice" },
    intent: "ai_decide",
    tone: "friendly",
    length: "short"
  });
  assert.deepEqual(errors, []);
  assert.ok(data.email);
});

test("does not apply the email-like check to auto-fetched conversation context", () => {
  const { data, errors } = validateGenerateReply({
    conversation: {
      subject: "T",
      messages: [{ sender: "A", body: "ok" }],
      latestMessage: { sender: "A", body: "ok" }
    },
    intent: "ai_decide",
    tone: "casual",
    length: "short"
  });
  assert.deepEqual(errors, []);
  assert.ok(data.conversation);
});
