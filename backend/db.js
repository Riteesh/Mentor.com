const mysql = require('mysql2/promise');

// Cloud MySQL hosts (for example Aiven) require an encrypted connection.
// Set DB_SSL=true, and DB_SSL_CA to the provider's CA certificate so the server is also verified.
function sslOptions() {
  if (process.env.DB_SSL !== 'true') return undefined;
  if (process.env.DB_SSL_CA) {
    return { ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true };
  }
  // Without the CA certificate the connection is still encrypted, but the server's certificate is not checked
  return { rejectUnauthorized: false };
}

function connectionSettings() {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    ssl: sslOptions(),
    charset: 'utf8mb4',
  };
}

// Simple pooled MySQL connection helper
let pool;

async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...connectionSettings(),
      database: process.env.DB_NAME || 'mentor_com',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { getPool, closePool, connectionSettings };
