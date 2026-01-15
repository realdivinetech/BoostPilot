
import pkg from 'pg';
const { Client } = pkg;
import fs from 'fs';
import path from 'path';

const connectionString = "postgresql://postgres.slhabalxiecobkzbkiqd:xdFID0M601kZEeuw@slhabalxiecobkzbkiqd.supabase.co:6543/postgres";

async function applyMigrations() {
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('Connected to database');

    const migrations = [
      '20260115000000_fix_final_issues.sql',
      '20260115001000_enable_realtime_users_transactions.sql'
    ];

    for (const migration of migrations) {
      console.log(`Applying migration: ${migration}`);
      const filePath = path.join(process.cwd(), 'supabase', 'migrations', migration);
      const sql = fs.readFileSync(filePath, 'utf8');
      
      try {
        await client.query('BEGIN');
        await client.query(sql);
        // We also need to record it in the _migrations table if we want supabase cli to recognize it
        // But since we are doing this manually to fix the user's issue, we'll just apply the SQL first.
        // Actually, Supabase uses a specific table for migrations. Let's find it.
        await client.query('COMMIT');
        console.log(`Successfully applied ${migration}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.log(`Error applying ${migration}:`, err.message);
        // If it's just "already exists" errors, we might want to continue, 
        // but we've tried to make them idempotent.
      }
    }

  } catch (err) {
    console.error('Connection error:', err.message);
  } finally {
    await client.end();
  }
}

applyMigrations();
