# Every Euro

The envelope budgeting app runs at `/`. The Supabase demo at
`/persistence.html` saves one private note per signed-in user.

## Run locally

Install Node.js and dependencies, then start the development server:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To check the production build, run
`npm run build` and `npm run preview`.

Vite serves the frontend only. The persistence demo also needs the
`/api/supabase-config` Vercel Function and configured Supabase environment
variables; use a Vercel preview deployment to test that integration.
