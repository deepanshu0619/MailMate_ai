const health = (req, res) => {
  res.status(200).json({
    success: true,
    message: "MailMate AI backend is running"
  });
};

module.exports = { health };
