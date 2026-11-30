# Kombinara

> Interactive combinatorics e-module for senior high school (Kurikulum Merdeka, in Bahasa Indonesia).

## What it is

Students work through four topics in a fixed order. Each topic unlocks the next one:

1. **Kaidah Pencacahan** (sum rule and product rule)
2. **Faktorial**
3. **Permutasi**
4. **Kombinasi**

Each topic mixes explanations with interactive sections: contextual exploration, step-by-step worked examples and
mini reflections. Answers are checked by rules or by an LLM.

Around the topics:

- **Asesmen Diagnostik**: students must pass it before the first topic opens.
- **Latihan Pemahaman**: a formative assessment per topic, with AI evaluation and integrity monitoring (tab switches and similar events).
- **Aktivitas Siswa** and a closing page (**Penutup**).
- **Kombi**: highlight text in the material and ask the chatbot about it.
- **Learning Dashboard**: progress, diagnostic and assessment results, and an Excel export for teachers.

There are two roles, `siswa` and `guru`, stored in Supabase `app_metadata.role`. The app supports several schools:
each school has classes, and students join a class with its join code. Teachers sign up with their school's teacher
code and only see their own classes.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Auth | Supabase Auth (email/password and Google) |
| Database | PostgreSQL on Supabase. Most tables go through Prisma 5; `diagnostic_attempts` goes through the Supabase client |
| AI | OpenAI `gpt-4o` (structured outputs for grading, streaming for Kombi) |
| Cache / limits | Upstash Redis (cache, rate limiting) and Upstash Vector (Kombi semantic cache) |
| Charts / export | Recharts, ExcelJS |
| Math | KaTeX |
| Hosting | Vercel and Supabase |

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run db:generate          # generate the Prisma client
npm run dev
```

## Database changes

The schema is managed with hand-written SQL in `prisma/migrations/manual/`, run in the Supabase SQL editor. After a
change, update `prisma/schema.prisma` by hand and run `npm run db:generate`.

**Do not run `prisma db push` or `prisma migrate`.** The database has tables that are not in the Prisma schema
(for example `diagnostic_attempts`), and Prisma would drop them.

## Scripts

| Script | What it does |
|---|---|
| `dev` / `build` / `start` | Next.js. `build` also runs lint and the type check |
| `lint`, `typecheck` | ESLint, `tsc --noEmit` |
| `db:generate` | Generate the Prisma client |
| `db:studio` | Prisma Studio. It edits the live database, so use it with care |
| `supabase:types` | Regenerate `src/types/database.ts` (needs Supabase CLI login and `SUPABASE_PROJECT_ID`) |

---

*Solo developer project, used at one school and prepared for more.*
