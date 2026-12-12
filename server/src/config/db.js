const { Pool } = require('pg');
const env = require('./env');

// Pool dibuat sekali per proses; koneksi baru dibuka saat query pertama.
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
});

module.exports = pool;
