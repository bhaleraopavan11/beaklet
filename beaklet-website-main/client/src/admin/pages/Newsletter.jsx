import { useState } from 'react';
import { adminApi, asList, downloadCsv, idOf } from '../adminApi.js';
import { date } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { Button, Empty, Loaded, PageHead, Pager, Table, useToast } from '../ui.jsx';

const LISTS = { newsletter: 'Newsletter', launch: 'Tell me about the next launch' };

export default function Newsletter() {
  const { page, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('subscribers', { page, limit: 25 }).then(asList), key);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const download = async () => {
    setBusy(true);
    try {
      await downloadCsv('subscribers', 'beaklet-newsletter.csv');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead title="Newsletter list">
        <Button busy={busy} busyLabel="Making file…" onClick={download}>
          Download as spreadsheet (CSV)
        </Button>
      </PageHead>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <Table
                label="People who signed up"
                rows={items}
                rowKey={(s) => idOf(s) || `${s.email}-${s.list}`}
                columns={[
                  { label: 'Email', render: (s) => <span className="bka-strong">{s.email}</span> },
                  { label: 'Signed up for', render: (s) => LISTS[s.list] || s.list },
                  { label: 'Date', render: (s) => date(s.createdAt) },
                ]}
              />
              <Pager page={page} pages={pages} total={total} noun={total === 1 ? 'sign-up' : 'sign-ups'} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : (
            <Empty>Nobody has signed up yet. Sign-ups from the shop appear here.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
