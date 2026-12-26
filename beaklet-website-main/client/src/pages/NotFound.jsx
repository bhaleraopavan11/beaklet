import { Link } from 'react-router-dom';
import BackLink from '../components/layout/BackLink.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import '../styles/pages/notfound.css';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <main className="bk-404">
      <BackLink />
      <section className="utility-page">
        <img src="/media/img/bg-404.png" alt="Page Not Found" width="267" height="267" />
        <h1>Error 404</h1>
        <p>We can’t seem to find the page you’re looking&nbsp;for.</p>
        <Link to="/">Go back to homepage</Link>
      </section>
    </main>
  );
}
