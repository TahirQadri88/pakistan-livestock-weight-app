# Zinda Wazan backend

Cloudflare Worker + D1 database that replaces the old Google Sheet.

- `src/index.js`: the Worker. `POST /v1/farmer` and `POST /v1/calc` are called by the app; `/admin/*` is the owner portal's API.
- `portal/`: the owner portal pages. After changing them run `node worker/build-portal.mjs`, which packs them into `src/portal-files.js` for the Worker to serve.
- Live address (API and portal): https://zinda-wazan.animalhealthpk.workers.dev
- The app is also shown at https://wazan.animalhealth.pk by the small Worker in `worker-app/`, which fetches the files from GitHub Pages.
- `schema.sql`: the database tables (D1 database `zinda-wazan`).
- `test.mjs`: tests, run with `node worker/test.mjs` (no install needed).

## Putting it live
1. From this folder: `npx wrangler deploy` (or push to `main` with the two repository secrets named in `.github/workflows/backend.yml`).
2. Put the Worker's address in `API` in `js/sync.js` and add the same address to `connect-src` in the `Content-Security-Policy` line of `index.html`.
3. Open the Worker's address and create the portal password straight away: the first person to open it sets the password.

## Safety notes
- The app's addresses allowed to send data are listed in `APP_ORIGINS` in `src/index.js`.
- The portal password is stored only as a salted PBKDF2 hash. Five wrong tries lock that network address for 15 minutes.
- The weight is recalculated on the server from `js/estimator.js`; the app's own number is never trusted.
- A forgotten password is reset by deleting the two `pw_` rows from the `settings` table, then opening the portal to set a new one.
