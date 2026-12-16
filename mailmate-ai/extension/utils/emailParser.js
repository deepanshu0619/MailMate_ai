(function (global) {
  "use strict";

  var QUOTE_SELECTOR = ".gmail_quote";
  var SIGNATURE_SELECTORS = [".gmail_signature", "[data-smartmail='gmail_signature']"];
  var UI_SELECTORS = [
    ".adp",
    ".adB",
    ".adH",
    ".adL",
    ".adP",
    ".adD",
    ".adx",
    ".gmail_extra",
    ".acM",
    ".ajz",
    "script",
    "style",
    "noscript",
    "iframe"
  ];
  var BLOCK_TAGS = [
    "P", "DIV", "BR", "LI", "UL", "OL",
    "H1", "H2", "H3", "H4", "H5", "H6",
    "BLOCKQUOTE", "TABLE", "TR", "TD", "TH",
    "SECTION", "HEADER", "FOOTER"
  ];
  var SENT_FROM_RE = /(?:\n|^)Sent from my (?:iPhone|iPad|iPod|Android|BlackBerry|Windows Phone|device)[^\n]*$/i;
  var SIG_DASH_RE = /\n-{2,}\s*\n[^\n]{0,160}$/;

  function normalize(text) {
    return String(text || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function removeNodes(node, selectors) {
    selectors.forEach(function (sel) {
      node.querySelectorAll(sel).forEach(function (el) {
        el.remove();
      });
    });
    return node;
  }

  function collectText(node, out) {
    var tag = node.tagName;
    if (tag === "BR") {
      out.push("\n");
      return;
    }
    var isBlock = BLOCK_TAGS.indexOf(tag) !== -1;
    if (isBlock && out.length && out[out.length - 1] !== "\n") {
      out.push("\n");
    }
    node.childNodes.forEach(function (child) {
      if (child.nodeType === Node.TEXT_NODE) {
        out.push(child.nodeValue || "");
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        collectText(child, out);
      }
    });
    if (isBlock && out[out.length - 1] !== "\n") {
      out.push("\n");
    }
  }

  function getText(node) {
    if (!node) return "";
    var out = [];
    collectText(node, out);
    return out.join("");
  }

  function cleanText(text) {
    var out = String(text || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(SENT_FROM_RE, "")
      .replace(SIG_DASH_RE, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return out;
  }

  function extractBody(adn, removeQuotes) {
    var bodyNode = adn.querySelector(".a3s") || adn.querySelector(".ii.gt");
    if (!bodyNode) return { body: "", fullBody: "" };

    var fullNode = removeNodes(bodyNode.cloneNode(true), SIGNATURE_SELECTORS.concat(UI_SELECTORS));
    var fullText = cleanText(getText(fullNode));

    if (!removeQuotes) {
      return { body: fullText, fullBody: fullText };
    }

    var cleanNode = removeNodes(bodyNode.cloneNode(true), SIGNATURE_SELECTORS.concat(UI_SELECTORS));
    cleanNode.querySelectorAll(QUOTE_SELECTOR).forEach(function (el) {
      el.remove();
    });
    var cleanTextValue = cleanText(getText(cleanNode));

    return { body: cleanTextValue || fullText, fullBody: fullText };
  }

  function extractSender(adn) {
    var name = "";
    var email = "";

    var nameEl = adn.querySelector(".gD");
    if (nameEl) name = nameEl.textContent.trim();

    var mailEl = adn.querySelector('a[href^="mailto:"]');
    if (mailEl) {
      email = (mailEl.getAttribute("href") || "").replace(/^mailto:/, "").split("?")[0].trim();
      if (!name) name = mailEl.textContent.trim();
    }

    return formatSender({ name: name, email: email });
  }

  function formatSender(sender) {
    var name = (sender.name || "").trim();
    var email = (sender.email || "").trim();
    if (name && email && name !== email) return name + " <" + email + ">";
    return name || email || "Unknown";
  }

  function extractTimestamp(adn) {
    var wrap = adn.querySelector(".gF.gL .g2, .gL .g2, .g3");
    if (wrap && wrap.getAttribute && wrap.getAttribute("title")) {
      return wrap.getAttribute("title").trim();
    }
    var short = adn.querySelector("span.g3, .g3");
    if (short) return short.textContent.replace(/\s+/g, " ").trim();
    if (wrap) return wrap.textContent.replace(/\s+/g, " ").trim();
    return "";
  }

  function extractSubject(root) {
    var el = root.querySelector("h2.hP, .hP");
    if (el) return el.textContent.replace(/\s+/g, " ").trim();
    return "";
  }

  function parseWroteLine(text) {
    var line = String(text || "").trim();
    var m = line.match(/^On\s+(.+?)\s+wrote:\s*$/i);
    if (!m) return null;

    var rest = m[1].trim();
    var email = "";
    var em = rest.match(/<([^>]+)>\s*$/);
    if (em) {
      email = em[1];
      rest = rest.slice(0, em.index).trim();
    }

    var name = rest;
    var date = "";
    var nm = rest.match(/([^,]+)\s*$/);
    if (nm) {
      name = nm[1].trim();
      date = rest.slice(0, nm.index).replace(/,\s*$/, "").trim();
    }

    return { date: date, name: name, email: email };
  }

  function splitOnWroteLines(text) {
    var lines = String(text || "").split("\n");
    var parts = [];
    var current = [];
    lines.forEach(function (line) {
      if (/^On\s+.+wrote:\s*$/i.test(line.trim())) {
        if (current.length) parts.push(current.join("\n"));
        current = [line];
      } else {
        current.push(line);
      }
    });
    if (current.length) parts.push(current.join("\n"));

    return parts.map(function (block) {
      var trimmed = block.trim();
      var firstLine = trimmed.split("\n")[0];
      return {
        header: firstLine,
        body: trimmed.slice(firstLine.length).trim()
      };
    });
  }

  function cleanQuotedBody(text) {
    var out = String(text || "")
      .split("\n")
      .map(function (line) {
        return line.replace(/^>+\s?/, "");
      })
      .join("\n");
    return cleanText(out);
  }

  function parseQuotedHistory(adn) {
    var result = [];
    var quotes = adn.querySelectorAll(QUOTE_SELECTOR);

    quotes.forEach(function (quote) {
      var text = cleanText(quote.textContent || "");
      splitOnWroteLines(text).forEach(function (part) {
        var parsed = parseWroteLine(part.header);
        if (!parsed) return;
        var body = cleanQuotedBody(part.body);
        if (!body) return;
        result.push({
          sender: formatSender({ name: parsed.name, email: parsed.email }),
          body: body,
          timestamp: parsed.date
        });
      });
    });

    return result;
  }

  function parseConversationFromDom(root) {
    root = root || document;

    var subject = extractSubject(root);
    var adns = Array.prototype.slice.call(root.querySelectorAll(".adn"));

    if (adns.length === 0) {
      return { found: false, subject: subject, messages: [], latestMessage: null };
    }

    var messages = [];
    var seen = {};

    adns.forEach(function (adn) {
      var body = extractBody(adn, true);
      if (!body.body) return;
      var key = normalize(body.body);
      if (!key || seen[key]) return;
      seen[key] = true;
      messages.push({
        sender: extractSender(adn),
        body: body.body,
        timestamp: extractTimestamp(adn)
      });
    });

    if (messages.length <= 1) {
      var latestAdn = adns[adns.length - 1];
      if (latestAdn) {
        var lifted = parseQuotedHistory(latestAdn);
        lifted.forEach(function (m) {
          var key = normalize(m.body);
          if (!key || seen[key]) return;
          seen[key] = true;
          messages.push(m);
        });
      }
    }

    var latest = messages[messages.length - 1] || null;

    return {
      found: true,
      subject: subject,
      messages: messages,
      latestMessage: latest ? { sender: latest.sender, body: latest.body } : null
    };
  }

  global.MailMate = global.MailMate || {};
  global.MailMate.emailParser = { parseConversationFromDom: parseConversationFromDom };
})(globalThis);
