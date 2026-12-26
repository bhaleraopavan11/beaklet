function Option({ value, label, chosen, disabled, onChoose, children }) {
  const on = chosen === value;
  return (
    <div className={`bkco-option${on ? ' is-on' : ''}${disabled ? ' is-off' : ''}`}>
      <label>
        <input type="radio" name="paymentMethod" value={value} checked={on} disabled={disabled} onChange={() => onChoose(value)} />
        <span>{label}</span>
      </label>
      {(on || disabled) && children && <p>{children}</p>}
    </div>
  );
}

/** Razorpay or cash on delivery. */
export default function PaymentOptions({ config, value, onChange }) {
  const ready = config?.razorpayReady;
  return (
    <div className="bkco-options">
      <Option value="razorpay" label="Pay by Razorpay" chosen={value} disabled={!ready} onChoose={onChange}>
        {config && !ready
          ? 'Online payment is not switched on yet. Please use Cash on Delivery.'
          : 'Pay securely via UPI, Credit/Debit Card, or Internet Banking through Razorpay.'}
      </Option>
      {config?.codEnabled !== false && (
        <Option value="cod" label="Cash on Delivery" chosen={value} onChoose={onChange}>
          Pay with cash upon delivery.
        </Option>
      )}
    </div>
  );
}
