import { adminApi, asList, idOf } from '../adminApi.js';
import { dateTime } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { Empty, Loaded, PageHead, Pager, Status, Table } from '../ui.jsx';

const STATE = {
  unsubscribed: { label: 'Asked for no reminders', tone: 'quiet' },
  reminded: { label: 'Reminder sent', tone: 'info' },
  waiting: { label: 'No reminder yet', tone: 'quiet' },
};
const stateOf = (c) => (c.unsubscribed ? 'unsubscribed' : c.reminderSentAt ? 'reminded' : 'waiting');
// Saved carts keep the product's web address, so "beaklet-hornbill" is written back as "Beaklet Hornbill".
const title = (slug = 'item') => slug.replace(/(^|-)(\w)/g, (_, dash, c) => (dash ? ' ' : '') + c.toUpperCase());
const items = (c) => (c.items || []).map((i) => `${i.quantity || i.qty || 1} × ${i.name || title(i.slug)}`).join(', ');

export default function Carts() {
  const { page, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('carts', { page, limit: 25 }).then(asList), key);
  return (
    <>
      <PageHead title="Abandoned carts" />
      <p className="bka-muted">People who typed their email at checkout and left without paying.</p>
      <Loaded state={state}>
        {({ items: rows, total, pages }) =>
          rows.length ? (
            <>
              <Table
                label="Abandoned carts"
                rows={rows}
                rowKey={(c) => idOf(c) || c.email}
                columns={[
                  {
                    label: 'Email',
                    render: (c) => (
                      <>
                        <a className="bka-strong" href={`mailto:${c.email}`}>
                          {c.email}
                        </a>
                        <small>{items(c)}</small>
                      </>
                    ),
                  },
                  { label: 'Left on', render: (c) => dateTime(c.capturedAt) },
                  { label: 'Status', render: (c) => <Status map={STATE} value={stateOf(c)} /> },
                ]}
              />
              <Pager page={page} pages={pages} total={total} noun={total === 1 ? 'cart' : 'carts'} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : (
            <Empty>No abandoned carts. When someone leaves checkout half way, it shows up here.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
