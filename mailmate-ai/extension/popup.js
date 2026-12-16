const VALID_TONES = ["professional", "friendly", "casual", "formal", "concise"];
const VALID_LENGTHS = ["short", "medium", "detailed"];
const SAVED_TONE_KEY = "tone";
const SAVED_LENGTH_KEY = "length";

const state = {
  tone: "professional",
  length: "medium",
  source: "auto",
  messageIndex: -1
};

const statusText = document.getElementById("statusText");
const statusBanner = document.querySelector(".status-banner");
const emailPreview = document.getElementById("emailPreview");
const emailFrom = document.getElementById("emailFrom");
const emailSubject = document.getElementById("emailSubject");
const emailSnippet = document.getElementById("emailSnippet");
const emailThreadCount = document.getElementById("emailThreadCount");
const previewFromRow = document.getElementById("previewFromRow");
const previewSubjectRow = document.getElementById("previewSubjectRow");
const previewThreadRow = document.getElementById("previewThreadRow");
const previewMessageRow = document.getElementById("previewMessageRow");
const messageSelect = document.getElementById("messageSelect");
const sourceGroup = document.getElementById("sourceGroup");
const manualSection = document.getElementById("manualSection");
const manualFrom = document.getElementById("manualFrom");
const manualSubject = document.getElementById("manualSubject");
const manualBody = document.getElementById("manualBody");
const generateBtn = document.getElementById("generateBtn");
const generateLabel = generateBtn.querySelector(".btn-label");
const responseCard = document.getElementById("responseCard");
const responseText = document.getElementById("responseText");
const responseError = document.getElementById("responseError");
const dismissBtn = document.getElementById("dismissBtn");
const regenerateBtn = document.getElementById("regenerateBtn");
const regenerateLabel = regenerateBtn.querySelector(".btn-label");
const copyBtn = document.getElementById("copyBtn");
const insertBtn = document.getElementById("insertBtn");
const refreshBtn = document.getElementById("refreshBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const animToggleBtn = document.getElementById("animToggleBtn");

const SAVED_THEME_KEY = "theme";
const BRUTAL_THEME = "brutal";
const SAVED_ANIM_KEY = "animBg";

function applyTheme(theme) {
  const brutal = theme === BRUTAL_THEME;
  document.body.dataset.theme = brutal ? BRUTAL_THEME : "";
  themeToggleBtn.setAttribute("aria-pressed", String(brutal));
  themeToggleBtn.title = brutal ? "Switch to light theme" : "Switch to neo-brutalist theme";
}

function saveTheme(theme) {
  try {
    chrome.storage.local.set({ [SAVED_THEME_KEY]: theme }).catch(() => {});
  } catch (err) {
    // storage unavailable (e.g. non-extension context); ignore
  }
}

async function restoreTheme() {
  let prefs = {};
  try {
    prefs = await chrome.storage.local.get(SAVED_THEME_KEY);
  } catch (err) {
    prefs = {};
  }
  applyTheme(prefs[SAVED_THEME_KEY] === BRUTAL_THEME ? BRUTAL_THEME : "");
}

function applyAnimBg(enabled) {
  document.body.classList.toggle("anim-bg", enabled);
  animToggleBtn.setAttribute("aria-pressed", String(enabled));
  animToggleBtn.title = enabled ? "Turn off animated background" : "Turn on animated background";
}

function saveAnimBg(enabled) {
  try {
    chrome.storage.local.set({ [SAVED_ANIM_KEY]: enabled }).catch(() => {});
  } catch (err) {
    // storage unavailable (e.g. non-extension context); ignore
  }
}

async function restoreAnimBg() {
  let prefs = {};
  try {
    prefs = await chrome.storage.local.get(SAVED_ANIM_KEY);
  } catch (err) {
    prefs = {};
  }
  applyAnimBg(!!prefs[SAVED_ANIM_KEY]);
}

themeToggleBtn.addEventListener("click", () => {
  const next = document.body.dataset.theme === BRUTAL_THEME ? "" : BRUTAL_THEME;
  applyTheme(next);
  saveTheme(next);
});

animToggleBtn.addEventListener("click", () => {
  const next = !document.body.classList.contains("anim-bg");
  applyAnimBg(next);
  saveAnimBg(next);
});

restoreTheme();
restoreAnimBg();

const mailMateApi = globalThis.MailMateApi;

let currentConversation = null;
let lastPayload = null;
let canGenerate = false;
let activeAction = null;

function setGroupValue(gridId, key, value, { focus = false, persist = false } = {}) {
  const grid = document.getElementById(gridId);
  const button = Array.from(grid.querySelectorAll('button[data-value]')).find((btn) => btn.dataset.value === value);
  if (!button || button.disabled) return false;

  state[key] = value;
  grid.querySelectorAll('button[data-value]').forEach((btn) => {
    const selected = btn === button;
    btn.classList.toggle("selected", selected);
    btn.setAttribute("aria-checked", String(selected));
  });
  if (focus) button.focus();
  if (persist) saveSelection(key, value);
  return true;
}

function saveSelection(key, value) {
  if (key !== SAVED_TONE_KEY && key !== SAVED_LENGTH_KEY) return;
  try {
    chrome.storage.local.set({ [key]: value }).catch(() => {});
  } catch (err) {
    // storage unavailable (e.g. non-extension context); ignore
  }
}

async function restoreSelections() {
  let prefs = {};
  try {
    prefs = await chrome.storage.local.get([SAVED_TONE_KEY, SAVED_LENGTH_KEY]);
  } catch (err) {
    prefs = {};
  }
  if (VALID_TONES.includes(prefs[SAVED_TONE_KEY])) {
    setGroupValue("toneGrid", SAVED_TONE_KEY, prefs[SAVED_TONE_KEY]);
  }
  if (VALID_LENGTHS.includes(prefs[SAVED_LENGTH_KEY])) {
    setGroupValue("lengthGroup", SAVED_LENGTH_KEY, prefs[SAVED_LENGTH_KEY]);
  }
}

function bindSelectionGroup(gridId, key) {
  const grid = document.getElementById(gridId);

  grid.addEventListener("click", (event) => {
    const target = event.target.closest('button[data-value]');
    if (!target || target.disabled) return;
    setGroupValue(gridId, key, target.dataset.value, { persist: true });
  });

  grid.addEventListener("keydown", (event) => {
    const buttons = Array.from(grid.querySelectorAll('button[data-value]'));
    const currentIndex = buttons.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % buttons.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    } else {
      return;
    }

    event.preventDefault();
    setGroupValue(gridId, key, buttons[nextIndex].dataset.value, { focus: true, persist: true });
  });
}

bindSelectionGroup("toneGrid", "tone");
bindSelectionGroup("lengthGroup", "length");
restoreSelections();

function setStatus(text, kind) {
  statusText.textContent = text;
  statusBanner.classList.toggle("is-success", kind === "success");
  statusBanner.classList.toggle("is-error", kind === "error");
  statusBanner.classList.toggle("is-checking", kind === "checking");
}

function setGmailView(isGmail) {
  document.body.classList.toggle("not-gmail", !isGmail);
  emailPreview.classList.toggle("hidden", !isGmail);
  updateGenerateEnabled();
}

function updateGenerateEnabled() {
  if (state.source === "manual") {
    canGenerate = manualBody.value.trim().length > 0;
  } else {
    canGenerate = currentConversation !== null && !document.body.classList.contains("not-gmail");
  }
  generateBtn.disabled = activeAction !== null || !canGenerate;
}

function setPreviewRows(visible) {
  previewFromRow.classList.toggle("hidden", !visible);
  previewSubjectRow.classList.toggle("hidden", !visible);
  previewThreadRow.classList.toggle("hidden", !visible);
}

function getSelectedMessage(conversation) {
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const idx = state.messageIndex >= 0 && state.messageIndex < messages.length ? state.messageIndex : messages.length - 1;
  return idx >= 0 ? messages[idx] : null;
}

function populateMessageSelect(conversation) {
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  messageSelect.innerHTML = "";
  messages.forEach((message, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    const who = String(message.sender || "Unknown").split(" <")[0];
    const snippet = String(message.body || "").replace(/\s+/g, " ").trim();
    option.textContent = who + " — " + (snippet.slice(0, 50) || "(no body)");
    messageSelect.appendChild(option);
  });
  state.messageIndex = messages.length - 1;
  if (state.messageIndex >= 0) messageSelect.value = String(state.messageIndex);
  previewMessageRow.classList.toggle("hidden", messages.length < 2);
}

function updateEmailPreview(conversation, message) {
  const latest = message || conversation.latestMessage || {};
  emailFrom.textContent = latest.sender || "Unknown sender";
  emailSubject.textContent = conversation.subject || "(no subject)";

  const count = Array.isArray(conversation.messages) ? conversation.messages.length : 0;
  emailThreadCount.textContent = count ? (count === 1 ? "1 message" : count + " messages") : "1 message";

  const snippet = latest.body ? latest.body.replace(/\s+/g, " ").trim() : "";
  emailSnippet.textContent = snippet.length > 160 ? snippet.slice(0, 160) + "..." : snippet || "No readable content.";
}

function renderConversation(conversation) {
  setPreviewRows(true);
  populateMessageSelect(conversation);
  updateEmailPreview(conversation, getSelectedMessage(conversation));
}

function renderNoEmail(reason) {
  setPreviewRows(false);
  previewMessageRow.classList.add("hidden");
  if (reason === "content-unavailable") {
    emailSnippet.textContent = "The MailMate AI content script is not active. Refresh the Gmail tab, then reopen this popup.";
  } else if (reason === "parser-not-ready") {
    emailSnippet.textContent = "Gmail parser not ready. Refresh the Gmail tab and try again.";
  } else if (reason) {
    emailSnippet.textContent = "Could not read the email. Refresh the Gmail tab and try again.";
  } else {
    emailSnippet.textContent = "No email open. Open a message in Gmail to see it here.";
  }
}

function setSource(mode) {
  state.source = mode;
  sourceGroup.querySelectorAll("button[data-value]").forEach((btn) => {
    const selected = btn.dataset.value === mode;
    btn.classList.toggle("selected", selected);
    btn.setAttribute("aria-checked", String(selected));
  });

  const manual = mode === "manual";
  document.body.classList.toggle("manual-source", manual);
  manualSection.classList.toggle("hidden", !manual);
  emailPreview.classList.toggle("hidden", manual);

  if (manual) {
    previewMessageRow.classList.add("hidden");
    manualBody.focus();
  } else {
    setPreviewRows(true);
    if (currentConversation) {
      renderConversation(currentConversation);
    } else {
      renderNoEmail(null);
    }
  }
  updateGenerateEnabled();
}

function buildPayload() {
  if (state.source === "manual") {
    const body = manualBody.value.trim();
    if (!body) return null;
    const payload = {
      email: {
        sender: manualFrom.value.trim(),
        subject: manualSubject.value.trim(),
        body
      },
      intent: "ai_decide",
      tone: state.tone,
      length: state.length
    };
    return payload;
  }

  const conversation = currentConversation;
  if (!conversation) return null;
  const message = getSelectedMessage(conversation);
  if (!message) return null;

  const payload = {
    email: {
      sender: message.sender || "",
      subject: conversation.subject || "",
      body: message.body || ""
    },
    intent: "ai_decide",
    tone: state.tone,
    length: state.length
  };
  payload.conversation = conversation;
  return payload;
}

async function getTargetTab() {
  try {
    const prefs = await chrome.storage.local.get("gmailTabId");
    if (prefs.gmailTabId) {
      const tab = await chrome.tabs.get(prefs.gmailTabId).catch(() => null);
      if (tab && tab.id) return tab;
    }
  } catch (err) {
    // ignore
  }
  try {
    const tabs = await chrome.tabs.query({ url: "https://mail.google.com/*" });
    return tabs.find((t) => t.active) || tabs[0] || null;
  } catch (err) {
    return null;
  }
}

async function checkGmailStatus() {
  setStatus("Checking Gmail...", "checking");
  setGmailView(false);

  let tab = null;
  try {
    tab = await getTargetTab();
  } catch (err) {
    tab = null;
  }

  if (!tab || !tab.id) {
    setStatus("Please open Gmail to use MailMate AI.", "error");
    return;
  }

  chrome.tabs.sendMessage(tab.id, { type: "MAILMATE_HIDE_BUBBLE" }).catch(() => {});

  let response = null;
  try {
    response = await chrome.runtime.sendMessage({ type: "MAILMATE_GET_STATUS", tabId: tab.id });
  } catch (err) {
    response = null;
  }

  if (response && response.isGmail) {
    if (response.contentReady) {
      setStatus("Gmail detected ✓", "success");
      setGmailView(true);
      await loadConversation(tab.id);
    } else {
      setStatus("Refresh the Gmail tab to enable MailMate AI.", "error");
    }
  } else {
    setStatus("Please open Gmail to use MailMate AI.", "error");
  }
}

async function loadConversation(tabId) {
  let conversation = null;
  let errorReason = null;

  for (let attempt = 0; attempt < 5 && !conversation; attempt++) {
    try {
      const response = await chrome.runtime.sendMessage({ type: "MAILMATE_GET_CONVERSATION", tabId });
      if (response && response.found) {
        conversation = response;
      } else if (response && typeof response.error === "string") {
        errorReason = response.error;
      }
    } catch (err) {
      conversation = null;
    }
    if (!conversation && attempt < 4) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  currentConversation = conversation;
  if (conversation) {
    renderConversation(conversation);
  } else {
    renderNoEmail(errorReason);
  }
  updateGenerateEnabled();
}

function setBusy(action) {
  activeAction = action;
  const busy = action !== null;

  generateBtn.classList.toggle("loading", busy && action === "generate");
  regenerateBtn.classList.toggle("loading", busy && action === "regenerate");
  generateLabel.textContent = busy && action === "generate" ? "Generating..." : "✨ Generate Reply";
  regenerateLabel.textContent = busy && action === "regenerate" ? "Regenerating..." : "Regenerate";

  generateBtn.disabled = busy || !canGenerate;
  regenerateBtn.disabled = busy || !lastPayload;
  copyBtn.disabled = busy;
  insertBtn.disabled = busy;
}

function showResponse(reply) {
  responseText.value = reply;
  responseError.classList.add("hidden");
  copyBtn.textContent = "Copy";
  responseCard.classList.remove("hidden");
  responseCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showResponseError(message) {
  responseError.textContent = message;
  responseError.classList.remove("hidden");
  responseCard.classList.remove("hidden");
  responseCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function runGeneration(payload, action) {
  if (activeAction || !mailMateApi) {
    if (!mailMateApi) showResponseError("Extension API service failed to load. Reload the extension.");
    return;
  }
  responseError.classList.add("hidden");
  setBusy(action);
  try {
    const reply = await mailMateApi.generateReply(payload);
    lastPayload = payload;
    showResponse(reply);
  } catch (err) {
    showResponseError(err && err.message ? err.message : "Something went wrong. Please try again.");
  } finally {
    setBusy(null);
  }
}

function handleGenerate() {
  if (activeAction) return;
  const payload = buildPayload();
  if (!payload) {
    if (state.source === "manual") {
      showResponseError("Paste the email content first.");
    } else if (currentConversation) {
      showResponseError("Could not read the email content. Refresh the Gmail tab and reopen this email, then try again.");
    } else {
      showResponseError("No email is open. Open an email in Gmail first.");
    }
    return;
  }
  responseCard.classList.add("hidden");
  runGeneration(payload, "generate");
}

function handleRegenerate() {
  if (activeAction || !lastPayload) return;
  runGeneration(lastPayload, "regenerate");
}

async function handleCopy() {
  const text = responseText.value;
  if (!text || !text.trim() || copyBtn.disabled) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
  copyBtn.textContent = "Copied!";
  setTimeout(() => {
    copyBtn.textContent = "Copy";
  }, 1500);
}

async function handleInsert() {
  const text = responseText.value;
  if (!text || !text.trim() || insertBtn.disabled) return;

  let tab = null;
  try {
    tab = await getTargetTab();
  } catch (err) {
    tab = null;
  }
  if (!tab || !tab.id) {
    showResponseError("Could not find the Gmail tab.");
    return;
  }

  insertBtn.disabled = true;
  insertBtn.textContent = "Inserting...";
  try {
    const index = state.source === "auto" && currentConversation ? state.messageIndex : -1;
    const response = await chrome.tabs.sendMessage(tab.id, { type: "MAILMATE_INSERT_TEXT", text, index });
    if (response && response.ok) {
      insertBtn.textContent = "Inserted!";
      setTimeout(() => {
        insertBtn.textContent = "Insert into Gmail";
      }, 1500);
    } else if (response && response.error) {
      showResponseError(response.error);
    } else {
      showResponseError("The MailMate AI content script is not active on this tab. Reload the Gmail tab and try again.");
    }
  } catch (err) {
    showResponseError("Could not reach the Gmail tab: " + (err && err.message ? err.message : String(err)));
  } finally {
    setTimeout(() => {
      insertBtn.textContent = "Insert into Gmail";
      insertBtn.disabled = false;
    }, 400);
  }
}

sourceGroup.addEventListener("click", (event) => {
  const target = event.target.closest("button[data-value]");
  if (!target || target.disabled) return;
  setSource(target.dataset.value);
});

messageSelect.addEventListener("change", () => {
  state.messageIndex = Number(messageSelect.value);
  if (currentConversation) {
    updateEmailPreview(currentConversation, getSelectedMessage(currentConversation));
  }
});

manualBody.addEventListener("input", updateGenerateEnabled);

generateBtn.addEventListener("click", handleGenerate);
regenerateBtn.addEventListener("click", handleRegenerate);
dismissBtn.addEventListener("click", () => {
  responseCard.classList.add("hidden");
});
copyBtn.addEventListener("click", handleCopy);
insertBtn.addEventListener("click", handleInsert);

refreshBtn.addEventListener("click", () => {
  responseCard.classList.add("hidden");
  checkGmailStatus();
});

checkGmailStatus();
