# Every Euro

The app signs in with a Supabase email and password and loads the user's household budget. The connected view is currently read-only; editing remains available in the in-memory demo at `/?demo=true`. Demo changes reset on refresh.

Create a household and link the user in the database using `supabase/schema.sql`. An account must belong to exactly one household; selecting between multiple households is not yet supported. The database currently exposes member IDs rather than names, so other members are labelled by ID.

## Run locally

Install Node.js and dependencies, then run `npm install` and `npm run dev`. Open the local URL printed by Vite, adding `?demo=true` for the demo. To check the production build, run `npm run build` and `npm run preview`.

Vite serves the frontend only. Sign-in requires the `/api/supabase-config` Vercel Function and the `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` environment variables. Use a Vercel preview deployment to test that integration.
