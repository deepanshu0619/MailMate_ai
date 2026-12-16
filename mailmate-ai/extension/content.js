(() => {
  if (location.hostname !== "mail.google.com") return;

  document.querySelectorAll(".mailmate-bubble, .mailmate-panel").forEach((el) => el.remove());
  Array.from(document.querySelectorAll("style")).forEach((s) => {
    if (/\.mailmate-(bubble|panel)/.test(s.textContent || "")) s.remove();
  });

  const parseConversation = () => {
    try {
      const MailMate = globalThis.MailMate;
      if (MailMate && MailMate.emailParser && typeof MailMate.emailParser.parseConversationFromDom === "function") {
        const result = MailMate.emailParser.parseConversationFromDom();
        if (result && result.found && !(result.messages && result.messages.length)) {
          const adns = Array.prototype.slice.call(document.querySelectorAll(".adn"));
          console.warn(
            "[MailMate AI] parse debug:",
            JSON.stringify({
              ready: document.readyState,
              adnTotal: adns.length,
              adnSkippedAsAd: adns.filter((n) => n.classList.contains("ads") || n.classList.contains("adp")).length,
              adnWithA3s: adns.filter((n) => n.querySelector(".a3s")).length,
              adnWithIiGt: adns.filter((n) => n.querySelector(".ii.gt")).length,
              a3sWithText: adns.filter((n) => {
                const el = n.querySelector(".a3s");
                return el && el.textContent.trim().length > 0;
              }).length,
              gD: document.querySelectorAll(".gD").length,
              hP: (document.querySelector("h2.hP") || {}).textContent || "",
            })
          );
        }
        return result;
      }
    } catch (err) {
      return { found: false, error: String(err) };
    }
    return { found: false, error: "parser-not-ready" };
  };

  const clickReply = (scope) => {
    const candidates = Array.from(scope.querySelectorAll('[role="button"], .T-I, [aria-label]')).filter((el) => {
      const label = (el.getAttribute("aria-label") || el.getAttribute("title") || "").trim();
      return /^Reply(\s+all)?$/i.test(label);
    });
    const replyBtn = candidates[0];
    if (!replyBtn) {
      const labels = Array.from(document.querySelectorAll('[role="button"], [aria-label], [title]'))
        .map((el) => (el.getAttribute("aria-label") || el.getAttribute("title") || "").trim())
        .filter((label) => label && label.length < 60)
        .slice(0, 40);
      console.warn("[MailMate AI] Reply button not found. Button labels: " + JSON.stringify(labels));
      return false;
    }
    replyBtn.click();
    return true;
  };

  const waitForEditor = (timeout = 4000, exclude = []) => {
    return new Promise((resolve) => {
      const deadline = Date.now() + timeout;
      const check = () => {
        const editors = Array.from(document.querySelectorAll('[contenteditable="true"][role="textbox"]'));
        const candidate = editors.find((el) => !exclude.includes(el)) || null;
        if (candidate) return resolve(candidate);
        if (Date.now() >= deadline) return resolve(editors.length ? editors[0] : null);
        setTimeout(check, 150);
      };
      check();
    });
  };

  const insertIntoCompose = async (text, index) => {
    try {
      const adns = Array.prototype.slice.call(document.querySelectorAll(".adn"));
      const hasSpecificTarget = typeof index === "number" && index >= 0;
      const targetAdn =
        hasSpecificTarget && index < adns.length
          ? adns[index]
          : adns.length
            ? adns[adns.length - 1]
            : null;

      const existingEditors = Array.from(document.querySelectorAll('[contenteditable="true"][role="textbox"]'));
      let editor = null;

      if (hasSpecificTarget || existingEditors.length === 0) {
        if (!targetAdn) {
          return { ok: false, error: "No message found to reply to. Open the email and try again." };
        }
        const clicked = clickReply(targetAdn);
        if (!clicked) {
          return { ok: false, error: "No reply box is open and the Reply button was not found. Open the email and try again." };
        }
        editor = await waitForEditor(4000, existingEditors);
        if (!editor) {
          return { ok: false, error: "Reply box is taking too long to open. Open it manually and try again." };
        }
      } else {
        editor = existingEditors[0];
      }

      editor.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      selection.removeAllRanges();
      selection.addRange(range);

      let inserted = false;
      try {
        inserted = document.execCommand("insertText", false, text);
      } catch (err) {
        inserted = false;
      }
      if (!inserted) {
        editor.innerHTML = "";
        editor.appendChild(document.createTextNode(text));
      }
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: "Insert failed: " + String(err && err.message ? err.message : err) };
    }
  };

  const getTheme = () =>
    new Promise((resolve) => {
      try {
        chrome.storage.local.get("theme", (prefs) => {
          resolve(prefs && prefs.theme === "brutal" ? "brutal" : "");
        });
      } catch (err) {
        resolve("");
      }
    });

  const bubbleCss = (theme) => {
    if (theme === "brutal") {
      return (
        ".mailmate-bubble{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:2147483646;" +
        "width:44px;height:44px;border-radius:10px 0 0 10px;background:#fea82f;color:#121212;" +
        "font:800 13px/1 'DM Sans',-apple-system,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;" +
        "justify-content:center;cursor:move;box-shadow:-4px 4px 0 0 #121212;" +
        "border:2px solid #121212;user-select:none;touch-action:none;}" +
        ".mailmate-bubble:hover{background:#f59f1d;box-shadow:-5px 5px 0 0 #121212;}"
      );
    }
    return (
      ".mailmate-bubble{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:2147483646;" +
      "width:44px;height:44px;border-radius:10px 0 0 10px;background:#2563eb;color:#fff;" +
      "font:700 13px/1 -apple-system,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;" +
      "justify-content:center;cursor:move;box-shadow:-2px 2px 10px rgba(0,0,0,.25);" +
      "border:none;user-select:none;touch-action:none;}" +
      ".mailmate-bubble:hover{background:#1d4ed8;}"
    );
  };

  const panelCss = (theme) => {
    if (theme === "brutal") {
      return (
        ".mailmate-panel{position:fixed;top:16px;right:16px;z-index:2147483647;width:384px;height:620px;" +
        "display:flex;flex-direction:column;background:#ffffff;border:2px solid #121212;border-radius:12px;" +
        "box-shadow:4px 4px 0 0 #121212;overflow:hidden;font-family:'DM Sans',-apple-system,'Segoe UI',Roboto,sans-serif;}" +
        ".mailmate-panel-header{display:flex;align-items:center;justify-content:space-between;padding:6px 10px;" +
        "background:#000000;border-bottom:2px solid #fea82f;cursor:move;user-select:none;flex-shrink:0;}" +
        ".mailmate-panel-title{font-size:13px;font-weight:700;color:#ffffff;}" +
        ".mailmate-panel-actions{display:flex;gap:2px;}" +
        ".mailmate-panel-btn{border:2px solid #121212;background:#ffffff;color:#121212;font-size:13px;line-height:1;" +
        "padding:2px 6px;border-radius:6px;cursor:pointer;box-shadow:2px 2px 0 0 #121212;}" +
        ".mailmate-panel-btn:hover{background:#ffe3b3;box-shadow:3px 3px 0 0 #121212;}" +
        ".mailmate-panel-frame{width:100%;height:100%;border:none;flex:1;}"
      );
    }
    return (
      ".mailmate-panel{position:fixed;top:16px;right:16px;z-index:2147483647;width:384px;height:620px;" +
      "display:flex;flex-direction:column;background:#f8fafc;border:1px solid #d1d5db;border-radius:12px;" +
      "box-shadow:0 8px 30px rgba(0,0,0,.25);overflow:hidden;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;}" +
      ".mailmate-panel-header{display:flex;align-items:center;justify-content:space-between;padding:6px 10px;" +
      "background:#ffffff;border-bottom:1px solid #e5e7eb;cursor:move;user-select:none;flex-shrink:0;}" +
      ".mailmate-panel-title{font-size:13px;font-weight:700;color:#111827;}" +
      ".mailmate-panel-actions{display:flex;gap:2px;}" +
      ".mailmate-panel-btn{border:none;background:transparent;color:#6b7280;font-size:14px;line-height:1;" +
      "padding:4px 6px;border-radius:6px;cursor:pointer;}" +
      ".mailmate-panel-btn:hover{background:#f3f4f6;color:#111827;}" +
      ".mailmate-panel-frame{width:100%;height:100%;border:none;flex:1;}"
    );
  };

  let bubbleEl = null;
  let bubbleStyle = null;

  const showBubble = async () => {
    if (bubbleEl) return;
    const theme = await getTheme();
    if (bubbleEl) return;
    bubbleStyle = document.createElement("style");
    bubbleStyle.textContent = bubbleCss(theme);
    document.documentElement.appendChild(bubbleStyle);

    bubbleEl = document.createElement("div");
    bubbleEl.className = "mailmate-bubble";
    bubbleEl.setAttribute("role", "button");
    bubbleEl.title = "Open MailMate AI";
    bubbleEl.textContent = "MM";
    document.documentElement.appendChild(bubbleEl);

    let moved = false;
    let suppressClick = false;
    let offsetX = 0;
    let offsetY = 0;

    bubbleEl.addEventListener("pointerdown", (e) => {
      moved = false;
      suppressClick = false;
      const rect = bubbleEl.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      try {
        bubbleEl.setPointerCapture(e.pointerId);
      } catch (err) {
        // ignore
      }
    });

    bubbleEl.addEventListener("pointermove", (e) => {
      if (!bubbleEl.hasPointerCapture(e.pointerId)) return;
      moved = true;
      const width = bubbleEl.offsetWidth;
      const height = bubbleEl.offsetHeight;
      const left = Math.max(0, Math.min(window.innerWidth - width, e.clientX - offsetX));
      const top = Math.max(0, Math.min(window.innerHeight - height, e.clientY - offsetY));
      bubbleEl.style.right = "auto";
      bubbleEl.style.transform = "none";
      bubbleEl.style.left = left + "px";
      bubbleEl.style.top = top + "px";
    });

    bubbleEl.addEventListener("pointerup", (e) => {
      if (bubbleEl.hasPointerCapture(e.pointerId)) {
        try {
          bubbleEl.releasePointerCapture(e.pointerId);
        } catch (err) {
          // ignore
        }
      }
      if (moved) {
        suppressClick = true;
        moved = false;
        return;
      }
      hideBubble();
      chrome.runtime.sendMessage({ type: "MAILMATE_OPEN_POPUP" }).catch(() => {});
    });

    bubbleEl.addEventListener("click", (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    });
  };

  const hideBubble = () => {
    if (bubbleEl) {
      bubbleEl.remove();
      bubbleEl = null;
    }
    if (bubbleStyle) {
      bubbleStyle.remove();
      bubbleStyle = null;
    }
  };

  let panelEl = null;
  let panelFrame = null;
  let panelStyle = null;

  const showPanel = async () => {
    if (panelEl) {
      panelEl.style.display = "flex";
      return;
    }
    const theme = await getTheme();
    if (panelEl) return;

    panelStyle = document.createElement("style");
    panelStyle.textContent = panelCss(theme);
    document.documentElement.appendChild(panelStyle);

    panelEl = document.createElement("div");
    panelEl.className = "mailmate-panel";
    panelEl.innerHTML =
      '<div class="mailmate-panel-header">' +
      '<span class="mailmate-panel-title">MailMate AI</span>' +
      '<div class="mailmate-panel-actions">' +
      '<button class="mailmate-panel-btn" data-act="minimize" title="Minimize">─</button>' +
      '<button class="mailmate-panel-btn" data-act="close" title="Close">✕</button>' +
      "</div></div>";

    panelFrame = document.createElement("iframe");
    panelFrame.className = "mailmate-panel-frame";
    panelFrame.src = chrome.runtime.getURL("popup.html");
    panelEl.appendChild(panelFrame);
    document.documentElement.appendChild(panelEl);

    const header = panelEl.querySelector(".mailmate-panel-header");
    let offsetX = 0;
    let offsetY = 0;

    header.addEventListener("pointerdown", (e) => {
      if (e.target.closest("[data-act]")) return;
      const rect = panelEl.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      try {
        header.setPointerCapture(e.pointerId);
      } catch (err) {
        // ignore
      }
    });

    header.addEventListener("pointermove", (e) => {
      if (!header.hasPointerCapture(e.pointerId)) return;
      const width = panelEl.offsetWidth;
      const height = panelEl.offsetHeight;
      const left = Math.max(0, Math.min(window.innerWidth - width, e.clientX - offsetX));
      const top = Math.max(0, Math.min(window.innerHeight - height, e.clientY - offsetY));
      panelEl.style.left = left + "px";
      panelEl.style.top = top + "px";
      panelEl.style.right = "auto";
    });

    header.addEventListener("pointerup", (e) => {
      if (header.hasPointerCapture(e.pointerId)) {
        try {
          header.releasePointerCapture(e.pointerId);
        } catch (err) {
          // ignore
        }
      }
    });

    header.querySelector('[data-act="minimize"]').addEventListener("click", () => {
      hidePanel();
      showBubble();
    });
    header.querySelector('[data-act="close"]').addEventListener("click", hidePanel);
  };

  const hidePanel = () => {
    if (panelFrame) {
      panelFrame.remove();
      panelFrame = null;
    }
    if (panelEl) {
      panelEl.remove();
      panelEl = null;
    }
    if (panelStyle) {
      panelStyle.remove();
      panelStyle = null;
    }
  };

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message) return;
    if (message.type === "MAILMATE_IS_GMAIL") {
      sendResponse({ isGmail: true, url: location.href });
      return;
    }
    if (message.type === "MAILMATE_GET_CONVERSATION") {
      sendResponse(parseConversation());
    }
    if (message.type === "MAILMATE_INSERT_TEXT") {
      insertIntoCompose(String(message.text || ""), message.index).then(sendResponse);
      return true;
    }
    if (message.type === "MAILMATE_SHOW_BUBBLE") {
      showBubble();
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "MAILMATE_HIDE_BUBBLE") {
      hideBubble();
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "MAILMATE_SHOW_PANEL") {
      hideBubble();
      showPanel();
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "MAILMATE_HIDE_PANEL") {
      hidePanel();
      sendResponse({ ok: true });
      return;
    }
  });

  chrome.runtime.sendMessage({ type: "MAILMATE_CONTENT_READY" }).catch(() => {});
})();
