# For any AI working on this project

- Read `README.md` (status, how to run), then `docs/PRODUCTION_HANDOVER.md`. Before changing a page read `docs/PORTING.md`; before changing the server read `docs/API.md` and keep it true.
- The owner, Abbas, does not read code: explain in plain words.
- beaklet.com still runs on WordPress. Do not change the live site from here.
- Never commit `.env`, keys, or real customers' data. Never use live Razorpay keys on a developer's computer.
- Prices are worked out only in `server/src/lib/pricing.js`. An order's status changes only through `server/src/lib/orderService.js` and `refunds.js`.
- A new outside service (chat, payments, statistics) must be added to the list in `server/src/lib/security.js`, or browsers will block it.
- Run `npm run lint`, `npm test`, `npm run test:qa` and `npm run build` before committing. Never build while `npm run dev` is running.
- Work on a branch and open a pull request. Write what you did as a dated line in the README "Log", signed with your name.
