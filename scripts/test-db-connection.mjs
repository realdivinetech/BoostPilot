
import pkg from 'pg';
const { Client } = pkg;

const password = "xdFID0M601kZEeuw";
const projectRef = "slhabalxiecobkzbkiqd";

const hosts = [
  'db.slhabalxiecobkzbkiqd.supabase.co',
  'db.slhabalxiecobkzbkiqd.supabase.net'
];

async function testConnections() {
  for (const host of hosts) {
    console.log(`Testing host: ${host}`);
    const client = new Client({
      host,
      port: 6543,
      user: `postgres.${projectRef}`,
      password,
      database: 'postgres',
      ssl: { rejectUnauthorized: false }
    });

    try {
      await client.connect();
      console.log(`Successfully connected to ${host}`);
      const res = await client.query('SELECT version()');
      console.log('Version:', res.rows[0].version);
      await client.end();
      return host; // Found the working host
    } catch (err) {
      console.log(`Failed to connect to ${host}:`, err.message);
    }
  }
}

testConnections();
