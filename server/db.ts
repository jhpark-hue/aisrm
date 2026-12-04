import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from "@shared/schema";

// Get the PostgreSQL database URL from environment
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

// Create PostgreSQL connection using postgres-js (more compatible with Drizzle)
// Connection pool configuration for optimal performance
const connectionString = process.env.DATABASE_URL;
const client = postgres(connectionString, {
  max: 30,                    // Maximum pool size (increased from default 10 for better concurrency)
  idle_timeout: 30,           // Close idle connections after 30 seconds
  connect_timeout: 10,        // Connection timeout in seconds
  max_lifetime: 60 * 30,      // Maximum connection lifetime: 30 minutes
});

// Drizzle ORM setup with PostgreSQL
export const db = drizzle(client, { schema });

if (process.env.NODE_ENV === 'development') {
  console.log('PostgreSQL database connection initialized');
}