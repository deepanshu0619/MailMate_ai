const gmailTabIds = new Set();

function isGmailUrl(url) {
  return typeof url === "string" && url.startsWith("https://mail.google.com/");
}

async function findGmailTab() {
  try {
    const tabs = await chrome.tabs.query({ url: "https://mail.google.com/*" });
    return tabs.find((t) => t.id && t.url && isGmailUrl(t.url)) || null;
  } catch (err) {
    return null;
  }
}

async function ensureContentScript(tabId) {
  try {
    const pong = await chrome.tabs.sendMessage(tabId, { type: "MAILMATE_IS_GMAIL" });
    if (pong && pong.isGmail) {
      gmailTabIds.add(tabId);
      return true;
    }
  } catch (err) {
    // content script not injected yet
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["utils/emailParser.js", "content.js"]
    });
    gmailTabIds.add(tabId);
    return true;
  } catch (err) {
    return false;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  console.log("[MailMate AI] Installed.");
});

async function openMailMate() {
  const gmailTab = await findGmailTab();
  const gmailTabId = gmailTab ? gmailTab.id : null;

  try {
    await chrome.storage.local.set({ gmailTabId });
  } catch (err) {
    // ignore
  }

  if (gmailTabId) {
    try {
      await chrome.tabs.update(gmailTabId, { active: true });
    } catch (err) {
      // ignore
    }
    if (await ensureContentScript(gmailTabId)) {
      try {
        await chrome.tabs.sendMessage(gmailTabId, { type: "MAILMATE_SHOW_PANEL" });
        return;
      } catch (err) {
        // fall through to opening Gmail in a tab
      }
    }
  }

  try {
    await chrome.tabs.create({ url: "https://mail.google.com/" });
  } catch (err) {
    // ignore
  }
}

chrome.action.onClicked.addListener(openMailMate);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;

  if (message.type === "MAILMATE_OPEN_POPUP") {
    openMailMate();
    return;
  }

  if (message.type === "MAILMATE_CONTENT_READY") {
    if (sender.tab && sender.tab.id) {
      gmailTabIds.add(sender.tab.id);
    }
    return;
  }

  if (message.type === "MAILMATE_GET_STATUS") {
    handleStatusRequest(message.tabId, sendResponse);
    return true;
  }

  if (message.type === "MAILMATE_GET_CONVERSATION") {
    handleConversationRequest(message.tabId, sendResponse);
    return true;
  }
});

async function handleConversationRequest(tabId, sendResponse) {
  if (!Number.isInteger(tabId)) {
    sendResponse({ found: false, error: "no-tab" });
    return;
  }
  if (!(await ensureContentScript(tabId))) {
    sendResponse({ found: false, error: "content-unavailable" });
    return;
  }
  try {
    const result = await chrome.tabs.sendMessage(tabId, { type: "MAILMATE_GET_CONVERSATION" });
    sendResponse(result && typeof result === "object" ? result : { found: false, error: "bad-response" });
  } catch (err) {
    sendResponse({ found: false, error: "content-unavailable" });
  }
}

async function handleStatusRequest(tabId, sendResponse) {
  if (!Number.isInteger(tabId)) {
    sendResponse({ isGmail: false, contentReady: false });
    return;
  }

  let tab;
  try {
    tab = await chrome.tabs.get(tabId);
  } catch (err) {
    sendResponse({ isGmail: false, contentReady: false });
    return;
  }

  if (!isGmailUrl(tab.url)) {
    sendResponse({ isGmail: false, contentReady: false });
    return;
  }

  if (!(await ensureContentScript(tabId))) {
    sendResponse({ isGmail: true, contentReady: false });
    return;
  }

  let contentReady = gmailTabIds.has(tabId);
  try {
    const pong = await chrome.tabs.sendMessage(tabId, { type: "MAILMATE_IS_GMAIL" });
    contentReady = !!(pong && pong.isGmail);
    if (contentReady) {
      gmailTabIds.add(tabId);
    }
  } catch (err) {
    // content script just injected; ping raced ahead of listener
  }

  sendResponse({ isGmail: true, contentReady });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  gmailTabIds.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.url) return;
  if (isGmailUrl(changeInfo.url)) {
    gmailTabIds.add(tabId);
  } else {
    gmailTabIds.delete(tabId);
  }
});
