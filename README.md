# GroupBasket

[Open GroupBasket](https://groupbasket.pages.dev/) and select **Explore demo** to try the sample order.

GroupBasket helps families turn a school supplies list into a group order at a local shop. The price per kit can drop as families join. One parent collects the kits and distributes them at an agreed meeting point.

## Try the pilot

**Explore demo** opens a sample basket on your device. Switch roles in the demo bar to try the workflow. Reset clears the sample data. The demo never initiates payments.

1. A **shopkeeper** registers with their merchant UPI ID. An **admin** independently checks the shop and payment address before approving the account. The shop can then list each kit with a single price, bulk tiers and a maximum group size.
2. A **parent** pastes a school message, reviews the extracted materials, sets the join deadline and chooses a handover time and place. All times use IST. The original message is parsed in the browser. Check the list and remove personal details before saving.
3. The **lead parent** shares the invitation with trusted families. Any parent with the link can join while the basket is open. Members and the selected shop can see names, quantities and chat history. The shop choice is final.
4. The lead locks the total. The shop confirms availability and price. Each family approves the lead, pays the shop directly and submits a transaction reference. The shop must check the actual credit and amount in its merchant account. A reference alone does not prove payment.
5. Once the shop confirms all payments, it can mark the kits ready. The lead shows the pickup code at the counter. Other parents show their own codes when collecting kits from the lead.

For a problem, use **Report a problem** in the basket. Administrators can review reports, verify or suspend accounts and mark reports resolved. Refunds require manual action by the merchant. GroupBasket does not hold funds or automatically verify transfers.

## Run locally

Use Node.js 22.18 or later with npm.

```sh
npm install
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:3210/). The server uses SQLite under `.local` and creates `.local/owner-key.txt` on first use unless a dedicated admin key or hash already exists. The legacy `.local/admin-key` fallback must contain exactly one key. For frontend development run `npm run dev` separately with this server running. Never commit local keys or databases.

## Signing in

Use **Sign in → Admin or existing sign-in key** for the owner account and existing keys. A server-recognized owner key is the only path to admin access.

When Firebase is configured, new users verify an email and then choose their role. To keep a parent or shop account, select **I already have a GroupBasket key** during setup and enter the old key. Successful linking retires that key and preserves the user's ID, orders and verification status. Password reset is available on the login screen. A private key alone has no email recovery. Sign out on shared devices.

The client stores its Firebase session for the browser tab. The API checks the Firebase account, project, login method, verification and token lifetime on each authenticated request. Do not put a service account, account password or private key into Firebase web configuration.

## Production on Cloudflare Pages

1. Bind a D1 database as `DB`. Use separate databases, owner keys and Firebase projects for development and production. Do not bind production data to untrusted previews.
2. Set `ADMIN_KEY_HASH` to the lowercase SHA-256 hex digest of one dedicated owner key. Alternatively build on a trusted machine using the ignored owner file. The environment hash takes precedence. Production builds should set `REQUIRE_OWNER=1`.
3. Enable Email/Password in Firebase Authentication and authorize the deployed hostname. Set the Pages variable `FIREBASE_PUBLIC_CONFIG` to a JSON object with only the Firebase web app's public `apiKey`, `appId`, `projectId`, `authDomain` and a boolean `google`. Set the latter to true only after enabling the Google provider and configuring the public support email. Without the variable the server supports key-based pilot accounts. Local development accepts the same variable with a separate development project.
4. Use `npm run build` and upload the contents of `dist` including the Pages worker and routes. Verify `/api?health` returns schema 2 and the expected sign-in capabilities. This endpoint exposes no user or account data. Test email delivery and link handling using an address you control.
5. The GitHub Actions workflow runs checks for pull requests and main. Automatic Pages publishing is opt-in. Configure production environment secrets `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (scoped to Pages deployment) and `ADMIN_KEY_HASH`, then set repository variable `PAGES_DEPLOY` to `true`. Keep publishing off until the correct owner credential and binding have been verified.

## Database migration and recovery

[db/model.ts](db/model.ts) defines schema 2. [db/store.ts](db/store.ts) installs the schema on first database access. Existing v1 data is read from the pilot row, normalized and inserted in one D1 batch guarded by its original revision. The batch renames the source to `pilot_v1_backup`. Empty databases initialize directly at v2. [db/schema.sql](db/schema.sql) is for reproducing the old pilot format only.

A failed migration leaves the old database intact. After success, keep the backup private. For recovery, pause writes and export the current D1 database first. Restore into an isolated database and compare newer orders, memberships and identity changes before any cutover. Redeploying a v1 worker alone cannot read v2 tables. Later releases should use a forward fix to preserve new writes.

## Architecture and limits

The Vite client, Pages worker, Firebase identity adapter, business rules and SQL persistence are separate modules. The SQLite adapter runs the same migration and database queries in tests. The older Supabase adapter is for the key-only prototype.

The pilot still reads a full snapshot per refresh and uses one optimistic revision for concurrent writes, with per-table row diffs. Limit usage to small communities while monitoring D1 reads and Firebase quotas. Registration is capped at 500 users. Profile thumbnails are resized locally. School and class preferences and personal phone numbers are private. Shop business contacts are visible after approval. Avoid entering children's details in messages. Manual shop verification, payment reconciliation and refunds remain necessary.
