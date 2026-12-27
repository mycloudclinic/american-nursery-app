# Garden Center PWA

Next.js 14 + React 18 + Prisma 5 + NextAuth 4 + Cloudinary. Progressive web app.

## Commands

| Task | Command |
|---|---|
| Dev | `npm run dev` |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Prisma generate | `npm run db:generate` |
| Push schema | `npm run db:push` |
| Prisma Studio | `npm run db:studio` |
| Seed | `npm run db:seed` / `npm run seed:users` |
| Data import | `npm run import:real-data`, `npm run import:legacy` |

Setup notes: `AI_SETUP_GUIDE.md`, `CLOUDINARY_SETUP.md`, `env.example`.

## Code Quality

- Verify information before presenting it. No speculation without evidence.
- Change files one at a time so mistakes are catchable.
- Don't invent changes beyond what was asked.
- Preserve existing code — don't remove unrelated functionality or structures.
- Give all edits for a single file in one chunk, not multi-step instructions.
- Don't ask to confirm information already in context, or to verify
  implementations already visible in context.
- Don't propose changes to files that need no modification.
- Don't suggest whitespace-only changes.
- Link to real files, never placeholders.

## Clean Code

- Named constants over magic numbers, declared at file top or in a constants file.
- Names reveal purpose — why a thing exists and how it's used. No unclear abbreviations.
- Comments explain *why*, not *what*. Document APIs, complex algorithms, non-obvious side effects.
- One function, one job. If it needs a comment to explain what it does, split it.
- DRY: extract repetition, single sources of truth.
- Encapsulate: hide implementation, expose clear interfaces, move nested conditionals
  into well-named functions.
- Write tests before fixing bugs. Cover edge cases and error conditions.
- Small focused commits with clear messages.

## Database (Prisma)

- Proper schema design, migrations, and relation definitions.
- Correct field types, indexes, constraints, and enums.
- Optimize queries; handle transactions, pagination, and relation loading deliberately.
- Seed data through the seed scripts above.
- If Supabase is used: enforce RLS policies, proper auth and permissions,
  careful handling of sensitive data, encryption, and backups.

## Legacy rule files

`clean-code.mdc`, `codequality.mdc`, `database.mdc`, `database (1).mdc`,
`fastapi.mdc` are Cursor-era rules, now folded into this file. `fastapi.mdc`
covers a Python/FastAPI stack this repo does not use — it was not ported.
Safe to delete all five.
