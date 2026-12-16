"use strict";

const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-4o-mini";
const REQUEST_TIMEOUT_MS = 60000;

function getConfig() {
  return {
    apiKey: process.env.AI_API_KEY,
    baseUrl: process.env.AI_BASE_URL || DEFAULT_BASE_URL,
    model: process.env.AI_MODEL || DEFAULT_MODEL
  };
}

function cleanReply(content) {
  let reply = String(content || "").trim();
  reply = reply.replace(/^```[a-zA-Z0-9-]*\s*/i, "").replace(/\s*```$/, "").trim();
  return reply;
}

async function generateReply({ systemPrompt, userPrompt } = {}) {
  const config = getConfig();

  if (!config.apiKey) {
    const err = new Error("The AI service is not configured. Set AI_API_KEY on the server.");
    err.status = 503;
    err.expose = true;
    throw err;
  }

  if (!userPrompt || !String(userPrompt).trim()) {
    const err = new Error("A prompt is required");
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(config.baseUrl, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + config.apiKey,
        "HTTP-Referer": "https://mailmate-ai.local",
        "X-Title": "MailMate AI"
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: String(systemPrompt || "") },
          { role: "user", content: String(userPrompt) }
        ],
        temperature: 0.6,
        max_tokens: 1200
      })
    });
  } catch (err) {
    const message =
      err && err.name === "AbortError"
        ? "The AI service timed out."
        : "Could not reach the AI service.";
    const e = new Error(message);
    e.status = 502;
    e.expose = true;
    throw e;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    console.error("[MailMate AI] AI provider HTTP error: " + response.status);
    const err = new Error("The AI service could not complete the request.");
    err.status = 502;
    err.expose = true;
    throw err;
  }

  let payload;
  try {
    payload = await response.json();
  } catch (err) {
    const e = new Error("The AI service returned an invalid response.");
    e.status = 502;
    e.expose = true;
    throw e;
  }

  const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  const reply = cleanReply(content);
  if (!reply) {
    const err = new Error("The AI service returned an empty response.");
    err.status = 502;
    err.expose = true;
    throw err;
  }

  return reply;
}

module.exports = { generateReply };
