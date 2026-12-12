require('dotenv').config({ quiet: true });

const WAJIB = ['DATABASE_URL', 'JWT_SECRET'];

const hilang = WAJIB.filter((kunci) => !process.env[kunci]);

if (hilang.length > 0) {
  console.error(
    `[env] Variabel lingkungan wajib belum diisi: ${hilang.join(', ')}. ` +
      'Salin server/.env.example menjadi server/.env lalu lengkapi nilainya.'
  );
  process.exit(1);
}

module.exports = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1h',
  PORT: Number(process.env.PORT) || 3000,
};
