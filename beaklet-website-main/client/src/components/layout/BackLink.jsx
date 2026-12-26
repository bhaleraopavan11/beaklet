import { Link, useLocation, useNavigate } from 'react-router-dom';

/**
 * "← Back" in the top corner of every inner page, so nobody has to reach for the browser button.
 * It must be a direct child of the page's <main>: the stylesheet positions it from there.
 * Goes one step back if we got here from inside the site, otherwise to `to`, the shop (from a pen) or home.
 */
export default function BackLink({ to }) {
  const navigate = useNavigate();
  const { key, pathname } = useLocation();
  const onClick = (e) => {
    if (key === 'default') return; // first page of the visit: follow the link
    e.preventDefault();
    navigate(-1);
  };
  return (
    <Link className="bk-back" to={to || (pathname.startsWith('/product/') ? '/shop/' : '/')} onClick={onClick}>
      <span aria-hidden="true">&larr;</span> Back
    </Link>
  );
}
