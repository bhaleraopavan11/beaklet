# Performance

**Load testing: BLOCKED** (needs an authorised staging site). No response times, throughput or resource figures were measured.

## Asset weight (measured)
`client/public` is 61.8 MB: 3D models 20.5 MB, films 20.4 MB, JPG 10.8 MB, sound 4.4 MB, PNG 4.1 MB.

| Largest files | Size |
|---|---|
| pen models (`santorini`, `hornbill`, `kyoto`) | 7.3 / 6.7 / 6.5 MB |
| desktop films | about 4.5 MB each |
| phone films | about 2.4 MB each |

Recommendation: compress the models (meshopt or Draco) and load them only when the viewer is used.

## Watch under load (inspection)
- Admin customer list runs one order query per customer on the page.
- Product reviews are all loaded to compute the average.
- Importer looks up orders by `wpId`, which has no index.
- One instance only: rate limits and timers live in memory.

## Planned run (k6 or similar)
Home, shop, product, quote, order (COD), payment start and webhook at 10, 50 and 100 virtual users. Record average, p50, p95, p99, requests per second, error rate, CPU, memory and database latency. Never against production.
