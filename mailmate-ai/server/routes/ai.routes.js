"use strict";

const express = require("express");

const { generateReply } = require("../controllers/ai.controller");

const router = express.Router();

router.post("/generate-reply", generateReply);

module.exports = router;
