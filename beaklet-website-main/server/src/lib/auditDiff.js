// What changed, as { field: [before, after] }, for the audit log. Secrets are never copied into it.
const HIDDEN = /pass|secret|token|hash|recovery|signature|cookie/i;
// Internal ids are ignored: saving a list again gives its entries new ones without any real change.
const plain = (value) => JSON.parse(JSON.stringify(value ?? null), (key, v) => (key === '_id' ? undefined : v));

export function diff(before, after, keys = Object.keys(after || {})) {
  const changes = {};
  for (const key of keys) {
    const from = plain(before?.[key]);
    const to = plain(after?.[key]);
    if (JSON.stringify(from) !== JSON.stringify(to)) changes[key] = HIDDEN.test(key) ? ['[hidden]', '[hidden]'] : [from, to];
  }
  return changes;
}
