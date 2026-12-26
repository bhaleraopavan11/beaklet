import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../adminApi.js';
import { date, fullName, money } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { ORDER_STATUS } from '../lib/status.js';
import { Empty, Loaded, PageHead, Panel, Status, Table } from '../ui.jsx';

export default function Customer() {
  const { id } = useParams();
  const state = useLoad(() => adminApi.get('customers', id), id);
  return (
    <Loaded state={state}>
      {(data) => {
        const c = data.customer || data.user || data;
        const orders = data.orders || c.orders || [];
        const addresses = c.addresses || { shipping: c.shipping, billing: c.billing };
        const a = addresses.shipping?.line1 ? addresses.shipping : addresses.billing;
        return (
          <>
            <PageHead title={fullName(c) || c.email} back={{ to: '/admin/customers', label: 'All customers' }} />
            <Panel title="Details">
              <p>
                <a href={`mailto:${c.email}`}>{c.email}</a>
                {c.createdAt && <small>Account made {date(c.createdAt)}</small>}
              </p>
              {a?.line1 && (
                <address>
                  {fullName(a)}
                  <br />
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ''}
                  <br />
                  {a.city}, {a.state} {a.pincode}
                  <br />
                  {a.phone}
                </address>
              )}
            </Panel>
            <h2>Their orders</h2>
            {orders.length ? (
              <Table
                label="Orders by this customer"
                rows={orders}
                rowKey={(o) => o.number}
                columns={[
                  {
                    label: 'Order',
                    render: (o) => (
                      <Link className="bka-strong" to={`/admin/orders/${encodeURIComponent(o.number)}`}>
                        {o.number}
                      </Link>
                    ),
                  },
                  { label: 'Placed', render: (o) => date(o.createdAt) },
                  { label: 'Status', render: (o) => <Status map={ORDER_STATUS} value={o.status} /> },
                  { label: 'Total', num: true, render: (o) => money(o.totalPaise) },
                ]}
              />
            ) : (
              <Empty>This customer has not ordered yet.</Empty>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
