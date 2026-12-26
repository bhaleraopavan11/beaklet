# Online payment (Razorpay)

Built and tested against a pretend Razorpay. **It has not yet been run against a real Razorpay account:** do the test-mode steps below before going live.

## Settings (`.env`, never committed)
| Name | What it is |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | from Razorpay → Account & Settings → API keys |
| `RAZORPAY_WEBHOOK_SECRET` | a long random word you choose, typed into Razorpay too |

Without the two keys, checkout offers cash on delivery only.

## Razorpay dashboard (once for test mode, again for live mode)
1. **Payment capture:** set to **automatic**. The server also captures an authorised payment itself, for exactly the order total, so money is not left to lapse.
2. **Webhook:** address `https://<your domain>/api/webhooks/razorpay`, the same secret, and tick:
   `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`.

## How it works
1. The server works out the total from the database and creates the Razorpay order.
2. After paying, the browser sends the signature to `POST /api/orders/:number/verify`. The server checks it, then asks Razorpay for the payment: `captured` → paid; `authorized` → capture, then paid; anything else → the order stays `pending`.
3. The webhook does the same if the customer closed the tab.
4. Not paid after 60 minutes (a setting): the server first asks Razorpay. If Razorpay holds money for the order, it is recorded as paid. Otherwise it is cancelled and the stock and coupon released; if Razorpay cannot be asked, the job keeps trying for up to 24 hours first. A payment arriving after a cancel reopens the order if stock allows, otherwise puts it `on_hold`.
5. A customer who tries again (another method, cart or address) has the old unpaid order cancelled first, only after Razorpay confirms nothing was paid.
6. The admin screen shows whether an order is paid, and asks before an unpaid online order is moved forward.

In production the server will not start with Razorpay keys but no webhook secret, and outside production it refuses `rzp_live_` keys.

## Refunds
- From the order screen in admin. If Razorpay's reply is lost, the refund shows as **not confirmed**: press **Check with Razorpay**. Do not refund it again by hand until you have checked.
- If a refund later fails (`refund.failed`), the order goes back to what it was, a note is added and the shop is emailed.
- Cash on delivery and imported orders without a `pay_…` id are refunded by hand; the screen only records it.
- Every refund and refund check is in Admin → Activity.

## Test mode, step by step
1. Put the **test** keys and webhook secret in `.env` and restart.
2. The webhook needs a public address: use a staging site (or a tunnel) for this.
3. Order with online payment using Razorpay's published test cards or UPI `success@razorpay`. Expect `processing`, an invoice number and the emails.
4. Fail a payment (`failure@razorpay`): the order shows `failed`.
5. Close the payment window, then choose cash on delivery: it must work, and the first order shows `cancelled`.
6. Refund part of a paid order, then the rest: status becomes `refunded`, the customer is emailed.
7. In the Razorpay dashboard, check the webhook deliveries all show success.
8. Lost webhook: on the trial site set a wrong `RAZORPAY_WEBHOOK_SECRET`, pay, and close the window before it confirms. After the 60 minutes the order must become paid, not cancelled. Put the right secret back.

## Rules that must stay true
- The amount charged is always `order.totalPaise` from the database.
- An order is paid only after a verified signature or webhook, and a captured payment of exactly that amount.
- Card details never touch this server.
