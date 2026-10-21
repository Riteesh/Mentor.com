// Creates all tables (schema.sql) and loads the demo data (seed.sql) into the database set in .env.
//
//   npm run db:setup -- --yes                 uses backend/.env
//   npm run db:setup -- --yes --env .env.cloud  uses another settings file (e.g. the cloud database)
//
// WARNING: this drops and recreates every table, so all existing data in mentor_com is lost.

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

const args = process.argv.slice(2);
const envIndex = args.indexOf('--env');
const envFile = envIndex >= 0 ? args[envIndex + 1] : '.env';
dotenv.config({ path: path.join(__dirname, '..', envFile), quiet: true });

const { connectionSettings } = require('../db');

async function main() {
  const settings = connectionSettings();
  if (!args.includes('--yes')) {
    console.log(`This will DELETE all data in the mentor_com database on ${settings.host}:${settings.port}`);
    console.log('and reload the demo data. Run again with --yes to continue.');
    process.exit(1);
  }
  const conn = await mysql.createConnection({ ...settings, multipleStatements: true });
  for (const file of ['schema.sql', 'seed.sql']) {
    await conn.query(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'));
    console.log(`Ran ${file}`);
  }
  const [[counts]] = await conn.query(
    'SELECT (SELECT COUNT(*) FROM mentor_com.users) AS users, (SELECT COUNT(*) FROM mentor_com.projects) AS projects'
  );
  console.log(`Done: ${counts.users} users and ${counts.projects} projects loaded on ${settings.host}.`);
  await conn.end();
}

main().catch((err) => {
  console.error(`Database setup failed: ${err.message}`);
  process.exit(1);
});
