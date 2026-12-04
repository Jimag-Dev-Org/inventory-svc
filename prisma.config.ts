import { defineConfig } from 'prisma/config';

// Prisma 7 reads the connection string from here, not from schema.prisma.
// The migration job gets DATABASE_URL from its own secret (the DDL user);
// the app never runs migrations.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // Not env(): that throws when unset, and `prisma generate` at image build
  // time has no database. `migrate deploy` still fails clearly without it.
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
