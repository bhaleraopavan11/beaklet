# Environment variables

Set them in the host's settings page, or in a `.env` file at the project root (see `.env.example`).
**Secret** values go only there: never into Git, a chat, an issue or a screenshot. "Required" means in production.

## Site

| Name | Required | Secret | Default | What it does |
|---|---|---|---|---|
| `NODE_ENV` | yes, `production` | no | `development` | serves the built site, marks cookies Secure, checks these settings |
| `PUBLIC_URL` | yes | no | `http://localhost:5173` in development | the address customers use, without a final slash; `https://` except on localhost |
| `PORT` | no | no | `4000` | port in production (most hosts set it) |
| `API_PORT` | no | no | `4000` | API port in development |
| `TRUST_PROXY` | behind a proxy | no | `0` | number of proxies in front of the app ([DEPLOYMENT.md](DEPLOYMENT.md)) |
| `CLIENT_ORIGIN` | no | no | `http://localhost:5173` | React dev server, development only |

## Database and files

| Name | Required | Secret | Default | What it does |
|---|---|---|---|---|
| `MONGODB_URI` | yes | **yes** | temporary database in `npm run dev` | `mongodb://…` or `mongodb+srv://…` |
| `MONGODB_MAX_POOL` | no | no | `20` | most database connections |
| `UPLOAD_DIR` | on a real host | no | `server/uploads` | product and return photos; must survive new releases |

## Admin sign-in

| Name | Required | Secret | Default | What it does |
|---|---|---|---|---|
| `MFA_SECRET_KEY` | for two-step sign-in | **yes** | none (a temporary key when developing without a database) | at least 32 random characters; encrypts authenticator keys. Changing it means setting up authenticators again (recovery codes still work) |
| `ADMIN_MFA_REQUIRED` | recommended `true` once all admins enrolled | no | `false` | admins without two-step sign-in can only set it up |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | no | **yes** | asked for | used by `createAdmin.js`; better left empty |

Make a key with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

## Payments (Razorpay)

| Name | Required | Secret | Default | What it does |
|---|---|---|---|---|
| `RAZORPAY_KEY_ID` | for online payment | no (sent to the browser) | none | `rzp_test_…` until go-live; `rzp_live_…` is refused outside production |
| `RAZORPAY_KEY_SECRET` | with the key id | **yes** | none | |
| `RAZORPAY_WEBHOOK_SECRET` | with the keys | **yes** | none | the same word typed into Razorpay's webhook page |
| `RAZORPAY_API_URL` | must be empty | no | Razorpay | tests only: redirects payment calls |

## Email

| Name | Required | Secret | Default | What it does |
|---|---|---|---|---|
| `SMTP_URL` | for email | **yes** | none: emails go to the log and database | `smtps://USER:PASSWORD@host:465` |
| `MAIL_FROM` | no | no | store name and email from settings | sender shown to customers |

## Statistics (empty = off)

`GA_ID`, `CLARITY_ID`, `META_PIXEL_ID`: public ids; the old site's are listed in [GO-LIVE.md](GO-LIVE.md).

## Only while moving from WooCommerce ([IMPORT.md](IMPORT.md))

`WOO_URL` (https), `WOO_KEY` and `WOO_SECRET` (**secret**): a REST API key with **Read** permission only.
Delete the key in WooCommerce after the move.

## Tools only

`LOAD_TEST_HOST` (allows the load test against that staging host), `CHROME_PATH` (`tools/compare-with-live`),
`QA_DEPS` (`qa/automation/verify/login-redirect.mjs`). None belongs on the server.
