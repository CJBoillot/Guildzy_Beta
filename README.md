# Guildzy v2

The rebuild of guildzy.com: one Next.js app on Vercel talking directly to one
Supabase Postgres database. Plan: "Guildzy Rebuild: Product and Technical Plan".

## Run it

```
npm install
cp .env.example .env.local   # then fill in DATABASE_URL
npm run dev
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server at http://localhost:3000 |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint |
| `npm test` | Unit tests |
| `npm run build` | Production build |
| `npm run db:generate` | Write a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to `DATABASE_SCHEMA` |

## The latency gate

`/api/health` runs one trivial query six times and reports each time, the
median of the warm ones, and whether it is under the 50 ms budget. Nothing
else is built until the deployed site passes it.

## Rules

- No horizontal scrolling at any width. Phone first.
- A page render uses at most three database queries.
- Database changes are migrations in `drizzle/`. Nothing is pasted by hand.
- Secrets live only in Vercel and Supabase settings.
