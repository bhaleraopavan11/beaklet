import { Router } from 'express';

// Addresses that only existed because of WordPress. Old links, bookmarks, emails and Google still use them.
export const redirects = Router();

const to = (target, status = 301) => (_req, res) => res.redirect(status, target);

redirects.get(['/product-category', '/product-category/*'], to('/shop/'));
redirects.get(['/feed', '/feed/*', '/comments/feed', '/comments/feed/*'], to('/'));
redirects.get('/wp-login.php', (req, res) => {
  const lost = req.query.action === 'lostpassword' || req.query.action === 'rp';
  res.redirect(301, lost ? '/my-account/lost-password/' : '/my-account/');
});
// 302: a shop owner's habit, not an address search engines should learn.
redirects.get(['/wp-admin', '/wp-admin/*'], to('/admin/', 302));
redirects.get(['/wp-sitemap.xml', '/wp-sitemap-*', '/sitemap_index.xml'], to('/sitemap.xml'));

// Photos kept their file names (see docs/PORTING.md), so old picture links can still work.
redirects.get(/^\/wp-content\/uploads\/\d{4}\/\d{2}\/([\w-]+(?:\.[\w-]+)*\.(?:png|jpe?g|webp|svg))$/i, (req, res) =>
  res.redirect(301, `/media/img/${req.params[0]}`)
);

// The old site's search (/?s=word) led to the shop.
redirects.get('/', (req, res, next) => (req.query.s === undefined ? next() : res.redirect(302, '/shop/')));
