# SEO

| Check | Status | Evidence |
|---|---|---|
| Titles, descriptions and Open Graph set by the server per page | PASS (inspection) | `seo/index.js`, `pages.js` |
| Product structured data, availability | PASS | SEO-02 |
| Head tags and structured data escape hostile text | PASS | SEO-01 |
| Private pages `noindex` and left out of sitemap | PASS | SEO-03 |
| Canonical URL from `PUBLIC_URL`, never the Host header; one trailing-slash form | PASS (inspection) | |
| Sitemap, robots, WordPress redirects (`wp-login`, `wp-admin`, feeds, categories, uploads, `?s=`) | PASS (inspection) | developer SEO tests not run |
| Old WordPress URL list compared with new destinations | NOT TESTED | needs the live URL list |
| Rich Results Test, crawl for broken links | NOT TESTED | needs a public URL |

**Limit:** page text is rendered in the browser; the server adds only head tags and a short `noscript` block for products. Check indexing in Search Console after launch.

**Before launch:** set `PUBLIC_URL`; without it canonical and sitemap links point to `localhost`.
