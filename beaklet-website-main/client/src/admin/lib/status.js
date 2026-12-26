// The words shown for each state. The keys are the server's names (they match WooCommerce).
// tone: warn = needs you, good = done, bad = went wrong, quiet = nothing to do.
export const ORDER_STATUS = {
  pending: { label: 'Waiting for payment', tone: 'quiet' },
  processing: { label: 'To send', tone: 'warn' },
  pre_ordered: { label: 'Pre-order', tone: 'info' },
  on_hold: { label: 'On hold', tone: 'warn' },
  completed: { label: 'Completed', tone: 'good' },
  cancelled: { label: 'Cancelled', tone: 'quiet' },
  refunded: { label: 'Refunded', tone: 'quiet' },
  failed: { label: 'Payment failed', tone: 'bad' },
};

export const PRODUCT_STATUS = {
  published: { label: 'In the shop', tone: 'good' },
  draft: { label: 'Draft (hidden)', tone: 'quiet' },
  archived: { label: 'Archived', tone: 'quiet' },
};

export const REVIEW_STATUS = {
  pending: { label: 'Waiting for you', tone: 'warn' },
  approved: { label: 'Showing in the shop', tone: 'good' },
  rejected: { label: 'Hidden', tone: 'quiet' },
};

// Which statuses the server lets an order move to from each one (server/src/lib/orderService.js).
export const NEXT_STATUSES = {
  pending: ['processing', 'pre_ordered', 'on_hold', 'cancelled', 'failed'],
  on_hold: ['processing', 'pre_ordered', 'completed', 'cancelled'],
  processing: ['on_hold', 'completed', 'cancelled'],
  pre_ordered: ['processing', 'on_hold', 'completed', 'cancelled'],
  failed: ['cancelled'],
};

export const PAYMENT = { razorpay: 'Online (Razorpay)', cod: 'Cash on delivery' };
