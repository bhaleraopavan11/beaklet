import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { adminApi, idOf } from '../adminApi.js';
import { useLoad, useUnsaved } from '../lib/hooks.js';
import { toForm, toProduct } from '../lib/productForm.js';
import { Button, Check, Confirm, Field, Loaded, PageHead, Panel, useToast } from '../ui.jsx';
import PictureField from './PictureField.jsx';
import NibList from './NibList.jsx';

const unwrap = (d) => d?.product || d;

export default function ProductEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const state = useLoad(() => (isNew ? Promise.resolve({}) : adminApi.get('products', id).then(unwrap)), id);
  return (
    <Loaded state={state} rows={8}>
      {(product) => <ProductForm key={idOf(product) || 'new'} product={product} onSaved={state.setData} />}
    </Loaded>
  );
}

function ProductForm({ product, onSaved }) {
  const id = idOf(product);
  const [saved, setSaved] = useState(() => toForm(product));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsaved(dirty);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  /** A labelled text box tied to one part of the form. */
  const text = (key, label, { hint, area, ...props } = {}) => (
    <Field label={label} hint={hint} error={errors[key]}>
      {(p) => {
        const common = { ...p, ...props, value: form[key], onChange: (e) => set(key)(e.target.value) };
        return area ? <textarea rows={area} {...common} /> : <input {...common} />;
      }}
    </Field>
  );
  const picture = (key, label, hint) => (
    <PictureField label={label} hint={hint} value={form.images[key]} onChange={(url) => setForm((f) => ({ ...f, images: { ...f.images, [key]: url } }))} />
  );

  const save = async (e) => {
    e.preventDefault();
    const { body, errors: problems } = toProduct(form, id ? saved : undefined);
    if (problems) {
      setErrors({ ...problems, form: 'Some boxes need fixing. They are marked in red.' });
      requestAnimationFrame(() => document.querySelector('.bka [aria-invalid]')?.focus());
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const next = unwrap(id ? await adminApi.put('products', id, body) : await adminApi.create('products', body));
      toast('Product saved');
      const fresh = toForm(next);
      setSaved(fresh);
      setForm(fresh);
      if (id) onSaved(next);
      else navigate(`/admin/products/${idOf(next)}`, { replace: true });
    } catch (err) {
      // The web address is made from the name and its own box is folded away, so show that problem under the name.
      if (err.status === 409 && err.fields.stock) {
        // Orders came in while the form was open: compare the next save with what is there now.
        const now = unwrap(await adminApi.get('products', id).catch(() => null));
        if (now) setSaved((s) => ({ ...s, stock: String(now.stock ?? 0) }));
      }
      setErrors({ ...err.fields, name: err.fields.name || err.fields.slug, price: err.fields.pricePaise, form: err.message });
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    await adminApi.remove('products', id);
    toast('Product archived');
    navigate('/admin/products');
  };

  return (
    <>
      <PageHead title={id ? product.name : 'Add a product'} back={{ to: '/admin/products', label: 'All products' }}>
        {id && product.slug && form.status === 'published' && (
          <a className="bka-btn bka-btn-plain" href={`/product/${product.slug}/`} target="_blank" rel="noreferrer">
            See it in the shop
          </a>
        )}
      </PageHead>
      <form onSubmit={save} noValidate>
        <div className="bka-cols">
          <div>
            <Panel title="Name and price">
              {text('name', 'Name', { hint: 'As customers see it, for example Beaklet Kyoto', maxLength: 120 })}
              <div className="bka-pair">
                {text('price', 'Price in rupees (₹)', { hint: 'Including GST', inputMode: 'decimal' })}
                {text('sku', 'Product code (SKU)', { hint: 'Your own short code' })}
              </div>
              <div className="bka-pair">
                {text('city', 'Short name', { hint: 'For example Kyoto. Filled from the name if empty.' })}
                {text('category', 'Group', { hint: 'For example City edition' })}
              </div>
            </Panel>
            <Panel title="Pictures">
              {picture('main', 'Pen on its own', 'Cut out, on a see-through background')}
              {picture('pdp', 'Square photo', 'Shown on the product page')}
              {picture('cover', 'Card picture', 'Shown in the shop list')}
              {picture('map', 'City map print', 'Background art for this edition')}
            </Panel>
            <Panel title="Words">
              {text('tagline', 'One-line tagline', { maxLength: 200 })}
              {text('shortDescription', 'Short description', { area: 4 })}
              {text('story', 'The story', { area: 8, hint: 'Leave an empty line between paragraphs.' })}
              {text('details', 'The details', { area: 6, hint: 'Leave an empty line between paragraphs.' })}
              {text('cardCta', 'Button words on the shop card', { hint: 'Leave empty for the usual words' })}
            </Panel>
            <Panel title="Nib choices">
              <NibList nibs={form.nibs} onChange={set('nibs')} error={errors.nibs} />
            </Panel>
          </div>

          <div>
            <Panel title="Can people see and buy it?">
              <Field label="Visibility" hint={form.status === 'published' ? 'Customers can see it.' : 'Only you can see it.'}>
                {(p) => (
                  <select {...p} value={form.status} onChange={(e) => set('status')(e.target.value)}>
                    <option value="draft">Draft (hidden)</option>
                    <option value="published">In the shop</option>
                    {saved.status === 'archived' && <option value="archived">Archived</option>}
                  </select>
                )}
              </Field>
              <Check label="Coming soon" hint="Shown in the shop, cannot be bought yet" checked={form.comingSoon} onChange={set('comingSoon')} />
              <Check label="Take pre-orders" hint="The button says “Pre-order now”" checked={form.preOrder} onChange={set('preOrder')} />
              {form.preOrder && text('availableOn', 'Ready to send on', { type: 'date' })}
              <Check label="Let customers review it" checked={form.reviewsEnabled} onChange={set('reviewsEnabled')} />
            </Panel>
            <Panel title="Stock">
              <Check label="Count stock" hint="The shop stops selling when it reaches 0" checked={form.trackStock} onChange={set('trackStock')} />
              {form.trackStock && (
                <div className="bka-pair">
                  {text('stock', 'In stock now', { inputMode: 'numeric' })}
                  {text('lowStockAt', 'Warn me at', { inputMode: 'numeric' })}
                </div>
              )}
            </Panel>
            <Panel title="Parcel size">
              {text('weightGrams', 'Weight in grams', { inputMode: 'decimal' })}
              <div className="bka-three">
                {text('l', 'Length (cm)', { inputMode: 'decimal' })}
                {text('w', 'Width (cm)', { inputMode: 'decimal' })}
                {text('h', 'Height (cm)', { inputMode: 'decimal' })}
              </div>
            </Panel>
            <details className="bka-panel">
              <summary>Advanced (for your developer)</summary>
              <Field label="Kind of product">
                {(p) => (
                  <select {...p} value={form.type} onChange={(e) => set('type')(e.target.value)}>
                    <option value="pen">Pen</option>
                    <option value="giftbox">Gift box</option>
                    <option value="accessory">Accessory</option>
                  </select>
                )}
              </Field>
              {text('slug', 'Web address ending', { hint: 'Changing this breaks old links' })}
              {text('order', 'Position in the collection', { inputMode: 'numeric' })}
              {text('ink', 'Edition colour', { hint: 'A colour code such as #2C45C4' })}
              {text('inkForeground', 'Text colour on the edition colour', { hint: 'For example #FFFFFF' })}
              {text('key', 'Media file name')}
              {text('model3d', '3D model file')}
            </details>
            {id && saved.status !== 'archived' && (
              <Panel title="Stop selling this">
                <p className="bka-muted">Archiving takes it out of the shop. Old orders keep it.</p>
                <Button kind="danger" onClick={() => setAsking(true)}>
                  Archive product…
                </Button>
              </Panel>
            )}
          </div>
        </div>

        <div className="bka-savebar">
          <span role="status" className={errors.form ? 'bka-error-text' : 'bka-muted'}>
            {errors.form || (dirty ? 'You have unsaved changes' : id ? 'All changes saved' : 'Not saved yet')}
          </span>
          <span className="bka-row">
            {dirty && (
              <Button
                onClick={() => {
                  setForm(saved);
                  setErrors({});
                }}
              >
                Undo changes
              </Button>
            )}
            <Button type="submit" kind="primary" busy={busy} disabled={!dirty}>
              {id ? 'Save changes' : 'Add product'}
            </Button>
          </span>
        </div>
      </form>
      {asking && (
        <Confirm title={`Archive ${product.name}?`} action="Archive product" onConfirm={archive} onClose={() => setAsking(false)}>
          <p>Customers will no longer see or buy it. You can bring it back later from Products, under Archived.</p>
          {dirty && <p>Your unsaved changes will be lost.</p>}
        </Confirm>
      )}
    </>
  );
}
