const { Pool } = require('pg');
require('dotenv').config();

const db = new Pool({
  connectionString: `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`,
  ssl: { rejectUnauthorized: false },
});

db.connect()
  .then(() => console.log('✅ Database connected successfully!'))
  .catch((err) => console.log('❌ Database connection failed:', err.message));

module.exports = db;