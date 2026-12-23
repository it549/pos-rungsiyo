const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

// Prisma 7 needs an explicit driver adapter at runtime (the CLI/Migrate URL
// lives in prisma.config.js). PostgreSQL only: DATABASE_URL is required and
// has no default so a missing setting can never silently point at another DB.
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required (postgresql://user:password@host:port/database)');
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

const prisma = new PrismaClient({ adapter });

module.exports = prisma;
