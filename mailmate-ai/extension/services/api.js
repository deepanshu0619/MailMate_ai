const API_BASE_URL = "http://localhost:3001";
const DEFAULT_TIMEOUT_MS = 60000;

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request(path, { method = "GET", body, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new ApiError("Request timed out. Check that the backend is running.", 504);
    }
    throw new ApiError("Could not reach the backend. Is it running on " + API_BASE_URL + "?", 0);
  } finally {
    clearTimeout(timeout);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch (err) {
    throw new ApiError("The backend returned an invalid response.", response.status);
  }

  if (!response.ok) {
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : "Backend error (HTTP " + response.status + ").";
    throw new ApiError(message, response.status);
  }

  return payload;
}

async function generateReply(data) {
  const payload = await request("/api/generate-reply", { method: "POST", body: data });
  if (!payload || payload.success !== true || typeof payload.reply !== "string" || !payload.reply.trim()) {
    throw new ApiError("The backend returned an invalid response.", 200);
  }
  return payload.reply.trim();
}

const api = { generateReply, ApiError };
globalThis.MailMateApi = api;
