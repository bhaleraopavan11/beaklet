import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, asList, downloadCsv } from '../adminApi.js';
import { date, fullName, money, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { ORDER_STATUS, PAYMENT } from '../lib/status.js';
import { Chips, Search } from '../ListTools.jsx';
import { Button, Empty, Loaded, PageHead, Pager, Status, Table, useToast } from '../ui.jsx';

export const orderCustomer = (o) => fullName(o.shipping) || fullName(o.customer) || o.customer?.email || 'Unknown';
export const itemCount = (o) => (o.lines || []).reduce((n, l) => n + l.quantity, 0);

export default function Orders() {
  const { q, status, page, typed, setTyped, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('orders', { page, limit: 25, q, status }).then(asList), key);
  const counts = useLoad(() => adminApi.summary().then((s) => s.statusCounts || {}));
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadCsv('orders', 'beaklet-orders.csv', { q, status });
    } catch (e) {
      toast(e.message);
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      label: 'Order',
      render: (o) => (
        <>
          <Link className="bka-strong" to={`/admin/orders/${encodeURIComponent(o.number)}`}>
            {orderCustomer(o)}
          </Link>
          <small>{o.number}</small>
        </>
      ),
    },
    { label: 'Placed', render: (o) => date(o.createdAt) },
    { label: 'Status', render: (o) => <Status map={ORDER_STATUS} value={o.status} /> },
    { label: 'Payment', render: (o) => PAYMENT[o.paymentMethod] || '' },
    { label: 'Items', num: true, render: (o) => (o.lines ? itemCount(o) : '') },
    { label: 'Total', num: true, render: (o) => money(o.totalPaise) },
  ];

  return (
    <>
      <PageHead title="Orders">
        <Button busy={exporting} busyLabel="Making file…" onClick={exportCsv}>
          {q || status ? 'Download these' : 'Download all'} as spreadsheet (CSV)
        </Button>
      </PageHead>
      <div className="bka-toolbar">
        <Search label="Search by order number, name or email" value={typed} onChange={setTyped} />
        <Chips
          label="Show orders that are"
          value={status}
          onChange={(v) => set({ status: v })}
          options={[{ value: '', label: 'All' }, ...Object.entries(ORDER_STATUS).map(([value, s]) => ({ value, label: s.label, count: counts.data?.[value] }))]}
        />
      </div>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <Table label="Orders" columns={columns} rows={items} rowKey={(o) => o.number} />
              <Pager page={page} pages={pages} total={total} noun={plural(total, 'order').split(' ')[1]} onPage={(p) => set({ page: String(p) })} />
            </>
          ) : q || status ? (
            <Empty action={<Button onClick={() => (setTyped(''), set({ q: '', status: '' }))}>Show all orders</Button>}>
              No orders match{q ? ` “${q}”` : ''}
              {status ? ` with status “${ORDER_STATUS[status]?.label || status}”` : ''}.
            </Empty>
          ) : (
            <Empty>No orders yet. They appear here as soon as a customer buys something.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
