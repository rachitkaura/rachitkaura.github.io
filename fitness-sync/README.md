# Fitness OS private sync (Cloudflare Workers + D1)

This service provides single-owner authentication and encrypted backup/sync for the Fitness OS app hosted on GitHub Pages.

## Security model

- The Worker accepts requests only from the Fitness OS GitHub Pages origin and the listed Capacitor development origins.
- A server login passphrase is configured as a Cloudflare Worker secret; it is never committed to GitHub or shipped in the app.
- Login returns a 12-hour bearer token. The app keeps it in memory only.
- Fitness records are encrypted in the browser with AES-256-GCM using a separate encryption passphrase via PBKDF2-SHA-256 (310,000 iterations). The encryption passphrase is never sent to the Worker; the Worker and D1 only receive ciphertext and a random salt.
- D1 stores one encrypted snapshot. The app retains its existing local-first storage and manual export/import.
- The API rejects other origins, limits failed login attempts per IP, validates payload size and salt format, and does not expose data without a valid token.

Use two different, unique passphrases of at least 20 characters: one server login passphrase and one local encryption passphrase. Do not reuse your GitHub password. The encryption passphrase is never transmitted to Cloudflare. If you lose it, encrypted cloud data cannot be recovered; retain periodic exported backups.

## One-time Cloudflare setup

1. Create/sign in to a Cloudflare account: https://dash.cloudflare.com/
2. Open **Workers & Pages** and create a D1 database named `fitness-os-db`.
3. In the D1 console, run the SQL in `schema.sql`.
4. Copy the database ID and replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.toml`.
5. Copy the D1 database ID into `database_id` in `wrangler.toml` (commit this non-secret ID to GitHub).
6. Create a Cloudflare API token with **Workers Scripts: Edit**, **D1: Edit**, and account-level access to your Cloudflare account. In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - `CLOUDFLARE_API_TOKEN` — the API token (secret).
   - `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID (secret).
7. Run **Actions → Deploy Fitness OS private sync → Run workflow** in GitHub. The workflow applies the D1 schema and deploys the Worker. Later changes under `fitness-sync/` deploy automatically.
8. Set the two Worker secrets in Cloudflare **Workers & Pages → fitness-os-sync → Settings → Variables and Secrets**:
   - `FITNESS_LOGIN_PASSWORD` — unique server login passphrase, at least 20 characters.
   - `SESSION_SECRET` — a separate random secret, at least 32 characters.
9. Copy the deployed Worker URL (for example, `https://fitness-os-sync.<your-subdomain>.workers.dev`). Open Fitness OS and paste it into **Private cloud sync**.

   - If using Wrangler locally: install Node.js and Wrangler, then run:
     ```sh
     npm install
     npx wrangler d1 execute fitness-os-db --remote --file=./schema.sql
     npx wrangler secret put FITNESS_LOGIN_PASSWORD
     npx wrangler secret put SESSION_SECRET
     npx wrangler deploy
     ```
   - Set `FITNESS_LOGIN_PASSWORD` to a unique server login passphrase of at least 20 characters.
   - Set `SESSION_SECRET` to a separate random secret of at least 32 characters.

## App behavior

- First device: unlock, then upload the existing local data to create the encrypted cloud snapshot.
- Additional device: unlock, choose **Restore cloud copy** to download and decrypt the cloud snapshot.
- Before replacing local data, export a local backup.
- Subsequent syncs use explicit upload/download actions. This avoids silently overwriting one device with another. Automatic background conflict resolution is intentionally not enabled in this first version.

## Important

- This is a private personal sync endpoint, not a multi-user service.
- Cloudflare free-tier limits and policies can change. D1 and Workers have separate quotas.
- Keep an independent JSON export periodically. The cloud snapshot is not a substitute for a second backup.
