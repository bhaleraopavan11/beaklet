// The activity log: who changed what, newest first.
import { adminApi, asList, idOf } from '../adminApi.js';
import { Search } from '../ListTools.jsx';
import { dateTime, money } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { Empty, Loaded, PageHead, Pager, Table } from '../ui.jsx';

const ACTIONS = {
  'admin.login': 'Signed in',
  'admin.login_failed': 'Sign-in refused',
  'admin.mfa_enabled': 'Turned on two-step sign-in',
  'admin.mfa_disabled': 'Turned off two-step sign-in',
  'admin.recovery_codes_replaced': 'Made new recovery codes',
  'product.create': 'Added a product',
  'product.update': 'Changed a product',
  'product.archive': 'Archived a product',
  'product.upload': 'Uploaded a picture',
  'coupon.create': 'Added a discount code',
  'coupon.update': 'Changed a discount code',
  'coupon.delete': 'Deleted a discount code',
  'settings.update': 'Changed settings',
  'order.status': 'Changed an order status',
  'order.tracking': 'Changed tracking',
  'order.note': 'Added an order note',
  'order.refund': 'Refunded',
  'order.refund_failed': 'Refund did not go through',
  'order.refund_check': 'Checked a refund',
  'review.status': 'Moderated a review',
  'review.delete': 'Deleted a review',
  'message.delete': 'Deleted a message',
  'export.orders': 'Downloaded orders',
  'export.subscribers': 'Downloaded subscribers',
};

/** "price: ₹3,753 → ₹3,500" for each changed field; other details as they are. */
function describe(changes = {}) {
  const show = (key, v) => (key.endsWith('Paise') && typeof v === 'number' ? money(v) : v === null ? 'empty' : JSON.stringify(v));
  return Object.entries(changes)
    .map(([key, v]) => (Array.isArray(v) && v.length === 2 ? `${key}: ${show(key, v[0])} → ${show(key, v[1])}` : `${key}: ${show(key, v)}`))
    .join('; ');
}

export default function Activity() {
  const { q, page, typed, setTyped, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('audit', { q, page, limit: 25 }).then(asList), key);

  return (
    <>
      <PageHead title="Activity log" />
      <Search label="Search by person, order or product" value={typed} onChange={setTyped} />
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <Table
                label="Back-office activity"
                rows={items}
                rowKey={(a) => idOf(a)}
                columns={[
                  { label: 'What', render: (a) => <span className="bka-strong">{ACTIONS[a.action] || a.action}</span> },
                  { label: 'Item', render: (a) => a.label || '' },
                  { label: 'Details', render: (a) => describe(a.changes) },
                  { label: 'Who', render: (a) => a.actorEmail || '' },
                  { label: 'When', render: (a) => dateTime(a.at) },
                ]}
              />
              <Pager page={page} pages={pages} total={total} noun={total === 1 ? 'entry' : 'entries'} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : (
            <Empty>Nothing has been recorded yet.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
