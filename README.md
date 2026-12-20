# Every Euro

Just a household budgeting app.

## Run locally

`npm install`
`npm run dev`

Open the local URL printed by Vite

An in-memory demo is available at `/?demo=true`.

## Production:

`npm run build`
`npm run preview`.

Vite serves the frontend only. Sign-in requires the `/api/supabase-config` Vercel Function and the `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` environment variables. Use a Vercel preview deployment to test that integration.

## Code style

`npm run lint` - common errors
`npm run format` - prettify 
`npm run format:check`

## Database migrations

For an existing database, run `supabase/add-transaction-comment.sql` in the
Supabase SQL Editor before deploying the expense comment feature. This preserves
existing transactions. New databases created with `supabase/schema.sql` already
include the column.
