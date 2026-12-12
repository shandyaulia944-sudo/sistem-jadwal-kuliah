const env = require('./config/env');
const app = require('./app');

app.listen(env.PORT, () => {
  console.log(`[server] berjalan di http://localhost:${env.PORT}`);
});
