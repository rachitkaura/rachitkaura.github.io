# Fitness OS private sync (Cloudflare Workers + D1)

Single-owner encrypted backup/sync for Fitness OS, which remains hosted on GitHub Pages.

## Security model

- Only the Fitness OS GitHub Pages origin and Capacitor app origins are allowed by CORS.
- A server login passphrase is stored as a Cloudflare Worker secret. It is not committed to GitHub or shipped in the app.
- Login issues a 12-hour bearer token held in memory by the app.
- Fitness records are encrypted in the browser with AES-256-GCM. A separate encryption passphrase is used with PBKDF2-SHA-256 (310,000 iterations); it is never sent to the Worker.
- D1 stores one encrypted snapshot, not readable fitness records.
- Failed logins are rate-limited per client IP using a keyed pseudonymous identifier; raw IP addresses are not stored in D1. The API validates authorization, payload size and salt format.
- Uploads use optimistic concurrency: a device can only replace the exact cloud version it last read. If another device uploads first, the stale upload is rejected with HTTP 409 and the app reloads the latest cloud version for review.
- Local storage, manual export/import and offline use remain available.

Use two different, unique passphrases of at least 20 characters: one server login passphrase and one local encryption passphrase. Do not reuse your GitHub password. If you lose the encryption passphrase, the cloud backup cannot be decrypted. Keep periodic independent JSON exports.

## One-time setup

1. Create/sign in to Cloudflare: https://dash.cloudflare.com/
2. Under **Workers & Pages → D1 SQL Database**, create a database named `fitness-os-db`.
3. Confirm `database_id` in `fitness-sync/wrangler.toml` matches your D1 database. The existing repository is already configured with the database ID supplied during setup; do not create a second database.
4. Create a Cloudflare API token with **Workers Scripts: Edit** and **D1: Edit** permissions scoped to your account.
5. In GitHub, open this repository's **Settings → Secrets and variables → Actions** and add:
   - `CLOUDFLARE_API_TOKEN` — the API token.
   - `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID.
6. In GitHub, open **Actions → Deploy Fitness OS private sync → Run workflow**. The workflow applies `schema.sql` to D1 and deploys the Worker. It also runs automatically on every push to `main` that changes `fitness-sync/`.
7. In Cloudflare, open **Workers & Pages → fitness-os-sync → Settings → Variables and Secrets** and add these as encrypted secrets:
   - `FITNESS_LOGIN_PASSWORD` — a unique server login passphrase, at least 20 characters.
   - `SESSION_SECRET` — a separate random secret, at least 32 characters.
8. Copy the Worker URL, such as `https://fitness-os-sync.<your-subdomain>.workers.dev`.
9. Open Fitness OS, go to **Private cloud sync**, enter the Worker URL and both passphrases, then choose **Unlock**.

## Validation

The repository includes a credential-free **Fitness OS code checks** workflow. Run it from GitHub **Actions → Fitness OS code checks → Run workflow** to check the Cloudflare Worker and all inline browser JavaScript for syntax errors. This does not deploy the Worker or require Cloudflare secrets.

## Optional local deployment

From the `fitness-sync/` directory, with Node.js installed and the D1 ID configured:

```sh
npm install
npx wrangler d1 execute fitness-os-db --remote --file=./schema.sql
npx wrangler secret put FITNESS_LOGIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler deploy
```

## App behavior

- First device: unlock, then choose **Upload this device** to create the encrypted cloud snapshot from existing local records.
- Additional device: unlock, then choose **Restore cloud copy**. The browser downloads and decrypts the snapshot locally.
- Before restoring or replacing a cloud copy, export a local backup. Restore validates the decrypted snapshot before changing local storage and attempts to roll back if applying it fails.
- The Worker URL is device configuration and is deliberately excluded from encrypted snapshots so restoring another device's backup does not replace this device's endpoint.
- Upload/download are explicit in this initial release. Automatic background conflict resolution is intentionally not enabled, avoiding silent overwrites between devices.

## Important

- This is a private personal sync endpoint, not a multi-user service.
- Cloudflare free-tier quotas and policies can change.
- Keep an independent JSON export periodically; the cloud snapshot is not a substitute for a second backup.

## Daily Claude review (optional)

The Worker also hosts a small coach channel. The app uploads a daily summary, a Claude scheduled task reviews it, and the next-session plan comes back to the app. Keys are created by the Worker when the signed-in app pairs, so no extra Cloudflare secrets are needed, and it stores three overwrite-in-place rows. See [CLAUDE_COACH.md](CLAUDE_COACH.md) for setup and the scheduled-task prompt.
