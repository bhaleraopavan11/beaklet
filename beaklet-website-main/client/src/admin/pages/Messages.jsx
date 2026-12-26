import { useState } from 'react';
import { adminApi, asList, idOf } from '../adminApi.js';
import { dateTime, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { Chips } from '../ListTools.jsx';
import { Button, Confirm, Empty, Loaded, PageHead, Pager, Status, useToast } from '../ui.jsx';

const STATE = { new: { label: 'New', tone: 'warn' }, done: { label: 'Handled', tone: 'good' } };

export default function Messages() {
  const { status, page, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('messages', { page, limit: 25, status }).then(asList), key);
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();

  const mark = async (m, handled) => {
    setBusy(idOf(m));
    try {
      await adminApi.patch('messages', idOf(m), { handled });
      toast(handled ? 'Marked as handled' : 'Marked as new again');
      state.reload();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHead title="Messages" />
      <div className="bka-toolbar">
        <Chips
          label="Show messages that are"
          value={status}
          onChange={(v) => set({ status: v })}
          options={[
            { value: '', label: 'All' },
            { value: 'new', label: 'New' },
            { value: 'handled', label: 'Handled' },
          ]}
        />
      </div>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <ul className="bka-cards">
                {items.map((m) => (
                  <Message key={idOf(m)} m={m} busy={busy === idOf(m)} onMark={mark} onDelete={setDeleting} />
                ))}
              </ul>
              <Pager page={page} pages={pages} total={total} noun={plural(total, 'message').split(' ')[1]} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : status ? (
            <Empty action={<Button onClick={() => set({ status: '' })}>Show all messages</Button>}>No messages are in this group.</Empty>
          ) : (
            <Empty>No messages yet. Contact and return requests from the shop arrive here.</Empty>
          )
        }
      </Loaded>
      {deleting && (
        <Confirm
          title="Delete this message?"
          action="Delete message"
          onConfirm={async () => {
            await adminApi.remove('messages', idOf(deleting));
            toast('Message deleted');
            state.reload();
          }}
          onClose={() => setDeleting(null)}
        >
          <p>The message from {deleting.name}{deleting.photos?.length ? ' and its photos' : ''} will be gone for good.</p>
        </Confirm>
      )}
    </>
  );
}

function Message({ m, busy, onMark, onDelete }) {
  const isReturn = m.kind === 'return';
  const subject = m.subject || (isReturn ? 'Return request' : 'Contact message');
  // Customers' photos are private, so they come through an admin-only address.
  const photos = (m.photos || []).map((_, i) => `/api/admin/messages/${idOf(m)}/photos/${i}`);
  return (
    <li>
      <div className="bka-card-head">
        <strong>
          {isReturn ? 'Return request' : 'Message'} from {m.name}
        </strong>
        <Status map={STATE} value={m.handled ? 'done' : 'new'} />
      </div>
      <small>
        {dateTime(m.createdAt)} · {m.email}
        {m.phone ? ` · ${m.phone}` : ''}
        {m.orderNumber ? ` · Order ${m.orderNumber}` : ''}
      </small>
      {m.subject && <h3>{m.subject}</h3>}
      {m.product && <p>Product: {m.product}</p>}
      {m.reason && <p>Reason: {m.reason}</p>}
      <p className="bka-pre">{m.message}</p>
      {photos.length > 0 && (
        <div className="bka-photos">
          {photos.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              <img src={url} alt={`Photo ${i + 1} sent by ${m.name}`} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      <div className="bka-row">
        <a className="bka-btn bka-btn-plain" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${subject}`)}`}>
          Reply by email
        </a>
        <Button kind={m.handled ? 'plain' : 'primary'} busy={busy} onClick={() => onMark(m, !m.handled)}>
          {m.handled ? 'Mark as new' : 'Mark as handled'}
        </Button>
        <Button onClick={() => onDelete(m)} disabled={busy}>
          Delete
        </Button>
      </div>
    </li>
  );
}
