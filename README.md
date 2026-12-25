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

Open [the local app](http://127.0.0.1:3210/). The server creates a SQLite database and a random owner key in the ignored `.local` folder. Use **Sign in** with the contents of `.local/admin-key` for local administration. Use separate browser profiles for each role. For frontend development, keep the server running and run `npm run dev` in another terminal.

Each account uses a randomly generated private key. Save it in a password manager during registration. Anyone who has the key can access that account. Keys have no email recovery. The browser keeps the active key in session storage and the server stores a digest. Sign out on shared devices. Never post keys, UPI PINs, children's details or handover codes in chat.

## Deploy on Cloudflare Pages

1. Create a D1 database and run [db/schema.sql](db/schema.sql). Bind it to the Pages production environment as `DB`.
2. Set the production secret `ADMIN_KEY_HASH` to the lowercase SHA-256 hex digest of a dedicated owner key. Alternatively, build on a trusted machine with an existing private `.local/admin-key` file. The build includes its digest in the server worker. The environment value takes precedence. A build without either digest has no administrator.
3. Run `npm run build`. Upload the **contents** of `dist` to Pages, including `_worker.js` and `_routes.json`. Redeploy after binding changes. Keep the source tree, local database and credentials out of the upload. Direct uploads are independent of GitHub pushes.
4. Check sign-in, shop approval and a test basket before onboarding families. Keep any test payments simulated.

## Design and limits

The React and TypeScript client uses Vite. The Pages worker serves `/api` and rechecks the actor and order stage for changes. The order engine and service are in [supabase/functions/basket](supabase/functions/basket). The Deno adapter there is optional. The default deployment uses D1. Chat and order status refresh by polling.

This is a small community pilot with open registration, a 500-account ceiling and one versioned state record. Storage can fill before that ceiling. Updates use optimistic concurrency with retries. Before expanding, move to separate tables, add registration abuse controls, managed account recovery, data retention and backup procedures, and automated merchant reconciliation. Track hosting usage against the chosen plan.
