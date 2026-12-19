# Every Euro

The envelope budgeting app runs at `/`. The Supabase demo at
`/persistence.html` saves one private note per signed-in user.

## Run locally

From the project directory, start a static server with Python 3:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) and press `Ctrl+C` to stop the server. Open the app over HTTP rather than directly as a `file://` URL, since browsers block its native JavaScript modules on `file://`. React is loaded from a CDN, so an internet connection is required. The budget app uses in-memory demo data and resets on refresh.

## Set up the demo

1. In Vercel Marketplace, add Supabase and connect a Supabase project to
   **every-euro**. An existing Supabase project also works.
2. In the Supabase SQL Editor, run [the demo schema](supabase/persistence-demo.sql)
   once. Keep the Supabase Data API enabled with the `public` schema exposed.
3. In Supabase Authentication, disable new user sign-ups if access should be
   invite-only. Under **Users**, create an email/password demo user and mark
   the email confirmed.
4. In Vercel **Settings → Environment Variables**, set the following values for
   the deployment environment you will test. Get the project URL from Supabase
   **Connect** and the publishable key from **Settings → API Keys**.

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Supabase project URL, such as `https://your-project.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key beginning with `sb_publishable_` |

   The configuration endpoint returns these two browser-safe values. Keep
   database passwords and Supabase secret or service-role keys out of them.
5. Redeploy after setting the variables. Open `/persistence.html`, sign in,
   save a note, and reload. Sign in from another browser to check that the note
   is stored in Supabase. A second account should see its own empty note.

The note table uses row-level security to limit reads, inserts, and updates to
the signed-in user's row. The envelope budget itself still runs in memory.
