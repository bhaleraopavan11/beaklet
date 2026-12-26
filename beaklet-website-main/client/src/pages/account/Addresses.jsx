import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Notices, useServerForm } from '../../components/account/useServerForm.jsx';
import AddressFields from '../../components/checkout/AddressFields.jsx';
import { checkAddress, cleanAddress, emptyAddress } from '../../components/checkout/address.js';
import { api } from '../../lib/api.js';

const TITLES = { billing: 'Billing address', shipping: 'Shipping address' };

function useAddresses() {
  const [state, setState] = useState({ saved: null, error: '' });
  useEffect(() => {
    let stale = false;
    api
      .addresses()
      .then((saved) => !stale && setState({ saved, error: '' }))
      .catch((e) => !stale && setState({ saved: null, error: e.message }));
    return () => {
      stale = true;
    };
  }, []);
  return state;
}

export default function Addresses() {
  const { saved, error } = useAddresses();
  return (
    <div className="woocommerce-MyAccount-content">
      <p>The following addresses will be used on the checkout page by default.</p>
      {error && <div className="woocommerce-error" role="alert">{error}</div>}
      <div className="bkord__addresses">
        {Object.entries(TITLES).map(([kind, title]) => {
          const a = saved?.[kind];
          return (
            <section key={kind}>
              <h2>{title}</h2>
              <p><Link to={`/my-account/edit-address/${kind}/`}>{a?.line1 ? 'Edit' : 'Add'} {title.toLowerCase()}</Link></p>
              {a?.line1 ? (
                <address>
                  <span>{a.firstName} {a.lastName}</span>
                  <span>{a.line1}</span>
                  {a.line2 && <span>{a.line2}</span>}
                  <span>{a.city} {a.pincode}</span>
                  <span>{a.state}</span>
                  <span>{a.phone}</span>
                </address>
              ) : (
                <address>You have not set up this type of address yet.</address>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function EditAddress() {
  const kind = useParams().kind === 'billing' ? 'billing' : 'shipping';
  const { saved, error } = useAddresses();
  const [address, setAddress] = useState(emptyAddress());
  const form = useServerForm();
  const navigate = useNavigate();

  useEffect(() => {
    const a = saved?.[kind];
    if (a?.line1) setAddress({ ...emptyAddress(), ...a });
  }, [saved, kind]);

  const onSubmit = (e) => {
    e.preventDefault();
    const found = checkAddress(address, kind);
    if (Object.keys(found).length) return form.fail(found);
    return form.run(async () => {
      await api.saveAddresses({ [kind]: cleanAddress(address) });
      navigate('/my-account/edit-address/');
    });
  };

  return (
    <div className="woocommerce-MyAccount-content">
      <h2>{TITLES[kind]}</h2>
      {error && <div className="woocommerce-error" role="alert">{error}</div>}
      <Notices form={form} />
      <form className="bkacc-address" ref={form.ref} onSubmit={onSubmit} noValidate>
        <AddressFields prefix={kind} value={address} errors={form.errors} onChange={(k, v) => setAddress((a) => ({ ...a, [k]: v }))} />
        <p className="form-row">
          <button type="submit" className="button" disabled={form.sending}>Save address</button>
        </p>
      </form>
    </div>
  );
}
