import { useEffect, useState } from 'react';
import { ApiError } from '../../lib/api.js';

async function call(path, options) {
  const res = await fetch(`/api${path}`, options).catch(() => null);
  if (!res) throw new ApiError('We could not reach the server. Please check your connection and try again.', 0);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong. Please try again.', res.status, data.fields);
  return data;
}

/** A pen's approved reviews, and the function that sends a new one (it waits for approval). */
export function useReviews(slug) {
  const [reviews, setReviews] = useState({ items: [], count: 0, average: 0 });

  useEffect(() => {
    let live = true;
    call(`/products/${encodeURIComponent(slug)}/reviews`)
      .then((data) => live && Array.isArray(data.items) && setReviews(data))
      .catch(() => {}); // the page reads fine without them: "first review is still unwritten"
    return () => { live = false; };
  }, [slug]);

  const send = (review) =>
    call(`/products/${encodeURIComponent(slug)}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review),
    });

  return { ...reviews, send };
}
