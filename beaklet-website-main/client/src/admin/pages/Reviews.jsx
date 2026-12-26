import { useState } from 'react';
import { adminApi, asList, idOf } from '../adminApi.js';
import { date, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { REVIEW_STATUS } from '../lib/status.js';
import { Chips } from '../ListTools.jsx';
import { Button, Confirm, Empty, Loaded, PageHead, Pager, Status, useToast } from '../ui.jsx';

export default function Reviews() {
  const { status, page, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('reviews', { page, limit: 25, status }).then(asList), key);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState('');
  const toast = useToast();

  const change = async (review, next) => {
    setBusy(idOf(review));
    try {
      await adminApi.patch('reviews', idOf(review), { status: next });
      toast(next === 'approved' ? 'Review is now showing in the shop' : 'Review hidden');
      state.reload();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHead title="Reviews" />
      <div className="bka-toolbar">
        <Chips
          label="Show reviews that are"
          value={status}
          onChange={(v) => set({ status: v })}
          options={[{ value: '', label: 'All' }, ...Object.entries(REVIEW_STATUS).map(([value, s]) => ({ value, label: s.label }))]}
        />
      </div>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <ul className="bka-cards">
                {items.map((r) => (
                  <li key={idOf(r)}>
                    <div className="bka-card-head">
                      <strong>{r.name}</strong>
                      <Status map={REVIEW_STATUS} value={r.status} />
                    </div>
                    <p>
                      <span className="bka-stars" aria-hidden="true">
                        {'★'.repeat(r.rating)}
                        {'☆'.repeat(5 - r.rating)}
                      </span>{' '}
                      {r.rating} out of 5{r.product?.name || r.productName ? ` for ${r.product?.name || r.productName}` : ''}
                    </p>
                    <p className="bka-pre">{r.text}</p>
                    <small>
                      {date(r.createdAt)}
                      {r.email ? ` · ${r.email}` : ''}
                      {r.verified ? ' · Bought this product' : ''}
                    </small>
                    <div className="bka-row">
                      {r.status !== 'approved' && (
                        <Button kind="primary" busy={busy === idOf(r)} onClick={() => change(r, 'approved')}>
                          Show in shop
                        </Button>
                      )}
                      {r.status !== 'rejected' && (
                        <Button disabled={busy === idOf(r)} onClick={() => change(r, 'rejected')}>
                          Hide
                        </Button>
                      )}
                      <Button onClick={() => setDeleting(r)}>Delete</Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pager page={page} pages={pages} total={total} noun={plural(total, 'review').split(' ')[1]} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : status ? (
            <Empty action={<Button onClick={() => set({ status: '' })}>Show all reviews</Button>}>No reviews are in this group.</Empty>
          ) : (
            <Empty>No reviews yet. New ones wait here until you say they can be shown.</Empty>
          )
        }
      </Loaded>
      {deleting && (
        <Confirm
          title={`Delete the review by ${deleting.name}?`}
          action="Delete review"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await adminApi.remove('reviews', idOf(deleting));
            toast('Review deleted');
            state.reload();
          }}
        >
          <p>It is removed for good. To keep it but not show it, choose Hide.</p>
        </Confirm>
      )}
    </>
  );
}
