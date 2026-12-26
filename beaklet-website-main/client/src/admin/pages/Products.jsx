import { Link } from 'react-router-dom';
import { adminApi, asList, idOf } from '../adminApi.js';
import { money, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { useListParams } from '../lib/useListParams.js';
import { PRODUCT_STATUS } from '../lib/status.js';
import { Chips, Search } from '../ListTools.jsx';
import { Button, Empty, Loaded, PageHead, Pager, Status, Table } from '../ui.jsx';

export const statusOf = (p) => p.status || (p.published === false ? 'draft' : 'published');
export const pictureOf = (p) => p.images?.main || p.images?.pdp || p.images?.cover || '';

export function Thumb({ src }) {
  return src ? (
    <img className="bka-thumb" src={src} alt="" loading="lazy" onError={(e) => e.currentTarget.classList.add('bka-broken')} />
  ) : (
    <span className="bka-thumb bka-broken" />
  );
}

export default function Products() {
  const { q, status, page, typed, setTyped, set, key } = useListParams();
  const state = useLoad(() => adminApi.list('products', { page, limit: 25, q, status }).then(asList), key);

  const columns = [
    {
      label: 'Product',
      render: (p) => (
        <span className="bka-product">
          <Thumb src={pictureOf(p)} />
          <span>
            <Link className="bka-strong" to={`/admin/products/${idOf(p)}`}>
              {p.name}
            </Link>
            <small>{p.sku}</small>
          </span>
        </span>
      ),
    },
    {
      label: 'Status',
      render: (p) => (
        <>
          <Status map={PRODUCT_STATUS} value={statusOf(p)} />
          <small>{[p.comingSoon && 'Coming soon', p.preOrder?.enabled && 'Pre-order'].filter(Boolean).join(', ')}</small>
        </>
      ),
    },
    {
      label: 'Stock',
      num: true,
      render: (p) =>
        !p.trackStock ? (
          <span className="bka-muted">{p.inStock === false ? 'Sold out' : 'Not counted'}</span>
        ) : p.stock <= 0 ? (
          <span className="bka-status bka-tone-bad">Sold out</span>
        ) : p.stock <= (p.lowStockAt ?? 5) ? (
          <span className="bka-status bka-tone-warn">{p.stock} left</span>
        ) : (
          p.stock
        ),
    },
    { label: 'Price', num: true, render: (p) => money(p.pricePaise) },
  ];

  return (
    <>
      <PageHead title="Products">
        <Link className="bka-btn bka-btn-primary" to="/admin/products/new">
          Add a product
        </Link>
      </PageHead>
      <div className="bka-toolbar">
        <Search label="Search by name or product code" value={typed} onChange={setTyped} />
        <Chips
          label="Show products that are"
          value={status}
          onChange={(v) => set({ status: v })}
          options={[{ value: '', label: 'All' }, ...Object.entries(PRODUCT_STATUS).map(([value, s]) => ({ value, label: s.label }))]}
        />
      </div>
      <Loaded state={state}>
        {({ items, total, pages }) =>
          items.length ? (
            <>
              <Table label="Products" columns={columns} rows={items} rowKey={idOf} />
              <Pager page={page} pages={pages} total={total} noun={plural(total, 'product').split(' ')[1]} onPage={(n) => set({ page: String(n) })} />
            </>
          ) : q || status ? (
            <Empty action={<Button onClick={() => (setTyped(''), set({ q: '', status: '' }))}>Show all products</Button>}>
              No products match{q ? ` “${q}”` : ' this filter'}.
            </Empty>
          ) : (
            <Empty>No products yet. Use “Add a product” to put the first one in the shop.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
