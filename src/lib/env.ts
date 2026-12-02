import { z } from "zod";

const schema = z.object({
  // Supabase pooler connection string (transaction mode, port 6543).
  DATABASE_URL: z.string().url().optional(),
  // "public" in production, "preview" for Vercel previews.
  DATABASE_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .default("public"),
});

export const env = schema.parse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  DATABASE_SCHEMA: process.env.DATABASE_SCHEMA || undefined,
});
