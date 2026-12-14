import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // Matches the default used by the bot at runtime, see src/persistence/ORM.ts
    url: process.env.DATABASE_URL ?? 'file:./prisma/dev.db',
  },
  // Litestream keeps its own tables in the database. Without this, `prisma db push` wants to drop them and fails.
  experimental: { externalTables: true },
  tables: { external: ['_litestream_seq', '_litestream_lock'] },
})
