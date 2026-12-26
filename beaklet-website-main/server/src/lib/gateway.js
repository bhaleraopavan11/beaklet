/** Orders imported from WooCommerce may have been paid through another gateway; keep its name on documents. */
export function otherGateway(order) {
  const provider = order.payment?.provider;
  return order.paymentMethod !== 'cod' && provider && !/razorpay/i.test(provider) ? provider : undefined;
}
