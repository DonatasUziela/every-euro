# Every Euro

The app signs in with a Supabase email and password and loads the user's household budget. Changes in the connected view are saved to Supabase. An in-memory demo is available at `/?demo=true`; demo changes reset on refresh.

For a new database, create the schema with `supabase/schema.sql`, then create a household and link the user. For an existing database created from the previous schema, run `supabase/mutations.sql` in the Supabase SQL editor before using budget and envelope mutations. This migration adds functions without resetting data. An account must belong to exactly one household; selecting between multiple households is not yet supported. The database currently exposes member IDs rather than names, so other members are labelled by ID.

## Run locally

Install Node.js and dependencies, then run `npm install` and `npm run dev`. Open the local URL printed by Vite, adding `?demo=true` for the demo. To check the production build, run `npm run build` and `npm run preview`.

Run `npm run lint` to check JavaScript, JSX, and React hooks for common errors. Use `npm run format` to format the JavaScript and JSX files, or `npm run format:check` to check formatting without changing them.

Vite serves the frontend only. Sign-in requires the `/api/supabase-config` Vercel Function and the `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` environment variables. Use a Vercel preview deployment to test that integration.
