import { Link } from 'react-router-dom';
import { adminApi, asList, idOf } from '../adminApi.js';
import { date, fullName, money, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { Search } from '../ListTools.jsx';
import { Button, Empty, Loaded, PageHead, Pager, Table } from '../ui.jsx';

// The server's names for these totals are not fixed by the contract, so the likely ones are accepted.
export const orderCount = (c) => c.orderCount ?? c.ordersCount ?? c.orders?.length;
export const spent = (c) => c.totalSpentPaise ?? c.spentPaise ?? c.totalPaise;

export default function Customers() {
  const { q, page, typed, setTyped, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('customers', { page, limit: 25, q }).then(asList), key);
  const columns = [
    {
      label: 'Customer',
      render: (c) => (
        <>
          <Link className="bka-strong" to={`/admin/customers/${idOf(c)}`}>
            {fullName(c) || c.email}
          </Link>
          {fullName(c) && <small>{c.email}</small>}
        </>
      ),
    },
    { label: 'Joined', render: (c) => date(c.createdAt) },
    { label: 'Orders', num: true, render: (c) => orderCount(c) ?? '' },
    { label: 'Spent', num: true, render: (c) => (spent(c) == null ? '' : money(spent(c))) },
  ];
  return (
    <>
      <PageHead title="Customers" />
      <div className="bka-toolbar">
        <Search label="Search by name or email" value={typed} onChange={setTyped} />
      </div>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <Table label="Customers" columns={columns} rows={items} rowKey={idOf} />
              <Pager page={page} pages={pages} total={total} noun={plural(total, 'customer').split(' ')[1]} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : q ? (
            <Empty action={<Button onClick={() => (setTyped(''), set({ q: '' }))}>Show all customers</Button>}>No customers match “{q}”.</Empty>
          ) : (
            <Empty>No customer accounts yet. People who buy without an account appear only in Orders.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
