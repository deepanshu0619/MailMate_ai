"use strict";

const { asyncHandler } = require("../utils/asyncHandler");
const { validateGenerateReply } = require("../utils/validation");
const { buildReplyPrompt } = require("../services/promptService");
const aiService = require("../services/aiService");

const generateReply = asyncHandler(async (req, res) => {
  const { data, errors } = validateGenerateReply(req.body);
  if (errors.length) {
    const err = new Error(errors.join("; "));
    err.status = 400;
    throw err;
  }

  const prompt = buildReplyPrompt(data);
  const reply = await aiService.generateReply(prompt);

  res.status(200).json({ success: true, reply });
});

module.exports = { generateReply };
