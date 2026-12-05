import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

export const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  schema: env.SCHEMA_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  // Connection pool configuration
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Listen for unexpected errors on idle clients
pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});

// Reusable query function
export const query = (text, params) => {
  return pool.query(text, params);
};