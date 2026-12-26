import { useState } from 'react';
import { adminApi, asList, idOf } from '../adminApi.js';
import { date } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { Button, Confirm, Empty, Loaded, PageHead, Status, Table, useToast } from '../ui.jsx';
import CouponDialog from './CouponDialog.jsx';

const STATE = {
  on: { label: 'Working', tone: 'good' },
  off: { label: 'Switched off', tone: 'quiet' },
  expired: { label: 'Expired', tone: 'quiet' },
};
const stateOf = (c) => (!c.active ? 'off' : c.expiresAt && new Date(c.expiresAt) < new Date() ? 'expired' : 'on');

export default function Coupons() {
  const state = useLoad(() => adminApi.list('coupons', { limit: 100 }).then(asList));
  const [editing, setEditing] = useState(null); // a coupon, or {} for a new one
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();

  const columns = [
    {
      label: 'Code',
      render: (c) => (
        <>
          <span className="bka-strong">{c.code}</span>
          <small>{c.description}</small>
        </>
      ),
    },
    { label: 'Status', render: (c) => <Status map={STATE} value={stateOf(c)} /> },
    { label: 'Ends', render: (c) => (c.expiresAt ? date(c.expiresAt) : 'No end date') },
    { label: 'Discount', num: true, render: (c) => `${c.percent}%` },
    { label: 'Times used', num: true, render: (c) => c.usedCount || 0 },
    {
      label: 'Change',
      render: (c) => (
        <span className="bka-row">
          <Button onClick={() => setEditing(c)} aria-label={`Edit ${c.code}`}>
            Edit
          </Button>
          <Button onClick={() => setDeleting(c)} aria-label={`Delete ${c.code}`}>
            Delete
          </Button>
        </span>
      ),
    },
  ];
  const add = (
    <Button kind="primary" onClick={() => setEditing({})}>
      Add a code
    </Button>
  );

  return (
    <>
      <PageHead title="Discount codes">{add}</PageHead>
      <Loaded state={state}>
        {({ items }) =>
          items.length ? (
            <Table label="Discount codes" columns={columns} rows={items} rowKey={idOf} />
          ) : (
            <Empty>No discount codes yet. A code gives customers a percentage off at checkout.</Empty>
          )
        }
      </Loaded>
      {editing && (
        <CouponDialog
          coupon={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast('Discount code saved');
            state.reload();
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={`Delete the code ${deleting.code}?`}
          action={`Delete ${deleting.code}`}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await adminApi.remove('coupons', idOf(deleting));
            toast('Discount code deleted');
            state.reload();
          }}
        >
          <p>Customers can no longer use it. Past orders keep their discount. To pause it instead, edit it and switch it off.</p>
        </Confirm>
      )}
    </>
  );
}
