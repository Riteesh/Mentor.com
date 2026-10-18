// Turns database failures into a clear message instead of a bare 500
function sendDbError(res, err, context) {
  console.error(`Error ${context}`, err);
  if (err.code === 'ER_NO_SUCH_TABLE') {
    return res.status(503).json({ message: 'Database not ready. Run schema.sql to create the tables.' });
  }
  if (['ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ECONNREFUSED'].includes(err.code)) {
    return res.status(503).json({
      message: 'Cannot connect to the database. Check the DB settings in backend/.env.',
    });
  }
  res.status(500).json({ message: 'Internal server error' });
}

module.exports = { sendDbError };
