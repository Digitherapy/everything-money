# Everything Money — website + WhatsApp membership starter

## Included
- Responsive educational homepage.
- Separate Free, Standard and Premium community routes.
- Free group route: `/community/free`.
- Protected paid group routes: `/community/standard` and `/community/premium`.
- Paid invitation URLs are read from server environment variables, not shipped to the browser.

## Important security status
This is a starter scaffold, **not a production-ready membership/payment system**. The login, database entitlement lookup and Paystack webhook are not implemented. The placeholder session tier must never be used as real proof of payment. Before launch, implement:
1. Real account authentication and secure session management.
2. Database-backed membership status and expiry.
3. Paystack server-side transaction verification and signed webhook handling.
4. Server-side entitlement checks on every paid invitation request.
5. Admin controls, audit logs, rate limiting and deployment secrets.
6. A process to remove expired members from paid WhatsApp groups. A changed invite link alone does not remove existing group members.

## Configure locally
1. Install Node.js 20 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add the WhatsApp invitation URLs to `.env` on your private server only.
5. Set a long random `SESSION_SECRET`.
6. Run `npm start` and open `http://localhost:3000`.

Do not commit `.env` or paste private paid invitation URLs into public source code or a public GitHub repository.

## Hosting
GitHub can store the source code. Use a server-capable host for this Express app; GitHub Pages cannot run the backend routes needed to protect paid invitations.
