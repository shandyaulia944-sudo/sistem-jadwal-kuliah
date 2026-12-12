function getHealth(req, res) {
  res.status(200).json({ data: { status: 'ok' } });
}

module.exports = { getHealth };
