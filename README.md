# EventLens

A product analytics dashboard built with Next.js, Express, MongoDB, TanStack Query and Recharts. Explore a sample funnel, track custom events, compare periods and share private projects with your team.

## Deploy on Vercel

Import this repository as a Next.js project. The public homepage and interactive demo work without any secrets. To enable accounts and tracking, configure the following server-side environment variables in Vercel and redeploy.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Hosted MongoDB connection string with read/write access to the dedicated `eventlens` database |
| `SMTP_URL` | Authenticated SMTP transport URL for Nodemailer |
| `SMTP_FROM` | Sender address accepted by the mail provider |

Allow database connections from the deployment environment. The Next.js API route reuses the Express application and caches its MongoDB client per function instance. On Vercel, sessions use Secure cookies and the local file mailbox is disabled. If a required setting is missing, private endpoints return HTTP 503. The demo runs entirely in the browser with synthetic events. Never commit credentials or local mailbox files.

## Start locally

Use Node.js 24 and npm. Run `npm ci` and then `npm run dev`. On Windows PowerShell you can use `npm.cmd`. Open http://localhost:3000. Express listens on 127.0.0.1 port 43127 and Next.js proxies /api.

The first launch downloads MongoDB 8.0.12 (about 750 MB on Windows) and stores data in .data. To use an existing MongoDB server instead, set MONGODB_URI in the shell before launching. The app uses the eventlens database.

| Local page | What to try |
| --- | --- |
| [Home](http://127.0.0.1:3000/) | Select a funnel step or change the time period in the example. |
| [Demo](http://127.0.0.1:3000/demo) | Explore the read-only Portfolio Studio dashboard without signing in. Try a filter with property `device` and value `Mobile`. The browser generates 60 days of synthetic events ending today. |
| [Sign up](http://127.0.0.1:3000/signup) | Register and verify an account. |
| [Dashboard](http://127.0.0.1:3000/dashboard) | Sign in, create a private project and open SDK setup. Real project reports use MongoDB. |

Use `npm test` to run the funnel and SDK integration tests with a temporary database. Run `npm run check` for TypeScript and `npm run build` then `npm start` to test the production build locally. Stop the dev process first.

## Accounts and project access

Choose **Create account** on the sign-in screen. Usernames are case-insensitive and accept 3–32 letters, digits, underscores or hyphens. Provide an email address and a password of 12–128 characters, then verify your email with the 16-character code before accessing projects. In local mode without `SMTP_URL` and `SMTP_FROM`, run `npm run inbox` to read verification and password reset codes from `.data/mail`. Use **Forgot password?** on the sign-in screen to request a 15-minute single-use recovery code; resetting a password revokes all existing sessions.

Every signed-in account can view the shared Portfolio Studio demo. The demo rejects new events and funnel changes. Create a project from the sidebar selector to start collecting private data. Projects created before authentication without an owner stay inaccessible until a database administrator assigns their owner to an existing lowercase username.

| Permission | Viewer | Editor | Owner |
| --- | --- | --- | --- |
| Read reports, events and SDK setup | Yes | Yes | Yes |
| Save funnel changes | No | Yes | Yes |
| View and manage membership | No | No | Yes |

To share a project, have the other person register first. Select your project, open **Project access**, enter their username and grant Viewer or Editor access. Change the role in the same panel or use the trash icon to revoke access. New requests use the current membership. Open dashboards refresh every 30 seconds.

Sessions expire after seven days. Use the sign-out button beside your username to revoke this browser's session. Passwords use salted scrypt hashes. Session tokens are stored as hashes in MongoDB and sent in HttpOnly, SameSite=Strict cookies. For HTTPS deployments set EVENTLENS_HTTPS=1 to enable Secure cookies. Keep the same hostname when switching pages.

## Collect events

1. Open the project menu and create a project.
2. Open **SDK setup** and copy the generated script into your test site. It records page_view when loaded.
3. Add tracking to the relevant interactions.

```js
await analytics.track("resume_uploaded")
await analytics.track("template_selected", {template: "minimal"})
await analytics.track("portfolio_exported")
```

Open **Events** to see totals and the latest 100 matching events. Reports refresh every 30 seconds. Under **Funnels**, edit the project's saved sequence of two to eight event names.

The SDK posts JSON to /api/track with project, visitor, session, name and optional properties. The server timestamps accepted events and responds with 201. The request limit is 16 KB. Ingestion is rate-limited per minute at the service (`EVENTLENS_SERVICE_RPM`, default 12000), project (`EVENTLENS_PROJECT_RPM`, default 3000), and visitor (`EVENTLENS_VISITOR_RPM`, default 120) levels, returning 429 with `Retry-After` when exceeded; the browser SDK backs off automatically until `Retry-After` elapses. Property names accept letters, numbers, underscores and hyphens. Use flat string, boolean or numeric values. Avoid sending personal information.

## Counting rules

- Anonymous visitor IDs are stored per origin and project in localStorage. If storage is unavailable they last for the page lifetime. Sessions expire after 30 minutes of inactivity.
- Date ranges include both UTC dates. Comparison uses the immediately preceding interval of equal length. A dash means the prior value was zero.
- Each visitor counts once per period and once per active day. Session totals count distinct visitor/session pairs.
- Funnel steps must occur in order within the range, possibly across sessions. Other events can intervene. Each visitor contributes once per reached step. Conversion divides finishers by starters. Loss divides the decrease by the preceding step count.
- Property filters apply to individual events before counting, including every funnel step. For a segmented funnel send the same segment property on every relevant event.

## Deployment boundaries

The server listens on loopback. Registration is open to anyone who can reach it. Authentication and ingestion quotas are per process. Before public use configure SMTP, registration controls, abuse monitoring and retention policies. Project IDs in browser scripts are public. Anyone with a project ID can submit events to that project through /api/track. Reading private data and changing settings require dashboard permissions. Use managed MongoDB with backups and HTTPS for remote hosting. The SDK has no offline queue or retry deduplication. Funnel queries group event histories by visitor, so load-test high-volume projects before deployment.


