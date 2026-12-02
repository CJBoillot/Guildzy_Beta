import { z } from "zod";

const schema = z.object({
  // Supabase pooler connection string (transaction mode, port 6543).
  DATABASE_URL: z.string().url().optional(),
  // "public" in production, "preview" for Vercel previews.
  DATABASE_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .default("public"),
  // Public by design: the project address and its publishable (anon) key.
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
});

export const env = schema.parse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  DATABASE_SCHEMA: process.env.DATABASE_SCHEMA || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
});
