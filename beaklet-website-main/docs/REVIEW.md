# Code reviews and what was done

Three separate reviews on 24 Dec 2026 (Claude, each by a reviewer that had not written the code). When someone reviews
again: add the findings here, check each one against the code, and write the answer beside it. Never delete one.

## Money, orders and stock

Tests: `server/test/money.test.js`, named by these numbers.

| # | Found | Answer |
|---|---|---|
| 1 | If Razorpay's reply to a refund got lost, the refund could be sent twice | Fixed: written down first as "unconfirmed", with a "Check with Razorpay" button |
| 2 | A customer's own unpaid order blocked their coupon and stock for an hour | Fixed: a new order replaces it, once Razorpay confirms nothing was paid |
| 3 | Saving a product in admin could put sold stock back on sale | Fixed |
| 4 | Invoice numbers could have gaps | Fixed: number and order are written in one step |
| 5 | A payment that was authorised but not captured counted as paid | Fixed: the server asks Razorpay, and captures if needed |
| 6 | A refund that failed later still showed as refunded | Fixed: undone, and the shop gets an email |
| 7 | A crash halfway through an order could leave stock or coupons stuck | Fixed: a timed job repairs them (`lib/repair.js`) |
| 8 | A full refund before shipping did not free the coupon | Fixed |
| 9 | The order export showed dates in the wrong time zone | Fixed: Indian time |
| 10 | Imported orders could look refundable through Razorpay when they were not | Fixed: only real `pay_…` ids |

## Security

| # | Found | Answer |
|---|---|---|
| 1 | Anyone could make the shop email their own text to any address (cart reminder, order email) | Fixed: reminders name only products on sale; no links in names and addresses; notes with links are left out of customer emails |
| 2 | Rate limits could be dodged with a made-up address header | Fixed: `TRUST_PROXY` setting, off by default; a second login limit per email address |
| 3 | A password link could prove an address it was not sent to | Fixed: the link remembers its address |
| 4 | Private links were written to the server log | Fixed: blanked out |
| 5 | Made-up cash-on-delivery orders could empty the stock | Limited: 20 items per order, 3 open orders a day per email or phone. No confirmation by code, like the old shop |
| 6 | Return photos could fill the disk | Fixed: only for a real order, 5 requests per order, stricter limit, delete button in admin |
| 7 | The price quote told whether an email had used a coupon | Fixed: checked only when ordering |
| 8 | Starting without settings opened a shop with the published test password | Fixed: the server refuses to start |
| 9 | Clarity could record names and addresses after moving inside the site | Fixed: those screens are masked |
| 10 | Saving the cart and paying shared one rate limit | Fixed: separate |
| 11 | No Content-Security-Policy | Fixed: `lib/security.js` |
| 12 | Small hints whether an email has an account | Register: fixed. Changing your own email to a taken one still says so: accepted, limited to 20 tries per 15 minutes |

## Shop pages

| # | Found | Answer |
|---|---|---|
| 1 | A product taken off sale stayed hidden in saved carts and blocked checkout | Fixed: taken out, with a message |
| 2 | A coupon could be dropped silently when the order was placed | Fixed |
| 3 | Closing the payment window kept the coupon locked | Fixed (Money 2) |
| 4 | Two gift boxes merged into one | Fixed: each box has its own `boxId`. Tests: `server/test/giftbox.test.js` |
| 5 | When products failed to load, pages said the cart was empty or the product did not exist | Fixed: "Try again" |
| 6 | Keyboard focus got lost behind drawers and pop-ups | Fixed: `client/src/hooks/useDialog.js` |
| 7 | Sort menu and the card's "Add to cart" bar only worked with a mouse | Fixed |
| 8 | A long gift note without spaces broke the layout | Fixed |
| 9 | Google Analytics counted "add to cart" more than once | Fixed: counted where the customer adds |
| 10 | Phones downloaded both hero films | Fixed. The 3D pen stays 6.7 MB, the same file as on the old site: worth shrinking |

## Production-readiness work (24 to 26 Dec 2026)

A review of the changes on `engineering/production-readiness` by a separate AI reviewer (GitHub Copilot), and what
the author found while writing the guides. Tests: `qa/automation`.

| # | Found | Answer |
|---|---|---|
| 1 | The new link check took quadratic time: one signed-in customer could freeze the server for about 50 seconds with one long name | Fixed: every repetition is limited, and the name is checked after shortening (VAL-06) |
| 2 | Admin sessions made before the upgrade kept working for up to 30 days | Fixed: an admin session with more than 12 hours left counts as signed out (AUTH-SESSION-02) |
| 3 | Sign-in with an old password hash took longer than for an unknown email | Fixed: the added work now equals what the old hash saves |
| 4 | Going back to the original code would have accepted any password for re-hashed accounts | Fixed: the new hash layout is rejected by the old code (AUTH-HASH-03) |
| 5 | The unique index on imported order ids could stop invoice numbering if it failed to build | Fixed: the index is not unique |
| 6 | The unpaid-order job could cancel an order with money if recording the payment failed | Fixed |
| 7 | The activity log listed unchanged lists as changes | Fixed |

## Outside packages

`npm audit --omit=dev` reported 4 known problems (MongoDB driver, React Router). Fixed on 24 Dec 2026 by moving to
Mongoose 9 and React Router 7; it now reports 0. Run it again before going live.
