/**
 * sip.555 — Instagram feed endpoint
 *
 * Deploy as a serverless function so the Meta access token stays on the server.
 * Never put the token in front-end JavaScript: anyone can read it there, and it
 * grants access to the connected account.
 *
 * ── Netlify ─────────────────────────────────────────────────────────────────
 *   Save as        netlify/functions/instagram.js
 *   Reachable at   /.netlify/functions/instagram
 *   Add a redirect in netlify.toml so the site can call /api/instagram:
 *
 *     [[redirects]]
 *       from = "/api/instagram"
 *       to   = "/.netlify/functions/instagram"
 *       status = 200
 *
 * ── Vercel ──────────────────────────────────────────────────────────────────
 *   Save as        api/instagram.js
 *   Reachable at   /api/instagram  (no redirect needed)
 *   Change the last line to:  export default async function handler(req, res)
 *   and reply with res.status(200).json(...)
 *
 * ── Environment variables ───────────────────────────────────────────────────
 *   IG_ACCESS_TOKEN   long-lived token for the connected Business/Creator account
 *   IG_USER_ID        the Instagram user id (optional — defaults to "me")
 *
 * ── Setup, once ─────────────────────────────────────────────────────────────
 *   1. sip.555 must be a Business or Creator account. Personal accounts have had
 *      no API access since the Basic Display API shut down on 4 Dec 2024.
 *   2. Create an app at developers.facebook.com and add the Instagram product.
 *   3. Authorise the account and generate a LONG-LIVED token (short-lived tokens
 *      last an hour and will break the feed the same afternoon).
 *   4. Paste it into the host's environment variables. Never commit it.
 *
 * ── Token expiry ────────────────────────────────────────────────────────────
 *   Long-lived tokens last ~60 days and only refresh if used. This function
 *   refreshes opportunistically (see maybeRefresh) but cannot write the new
 *   value back to the host's env store — so DIARISE a reminder to regenerate it
 *   every other month. A silently dead feed is the usual failure mode here.
 */

const FIELDS = [
  'id',
  'caption',
  'media_type',      // IMAGE | VIDEO | CAROUSEL_ALBUM
  'media_url',
  'thumbnail_url',   // videos only — the still we actually display
  'permalink',
  'timestamp',
].join(',');

const LIMIT = 12;          // fetch a few spare in case some are filtered out
const CACHE_SECONDS = 900; // 15 minutes — well inside Meta's rate limits

async function maybeRefresh(token) {
  // Best effort: keeps the token alive while it's still valid. The refreshed
  // value can't be persisted from here, so this only extends the current one.
  try {
    const url =
      'https://graph.instagram.com/refresh_access_token' +
      '?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token);
    await fetch(url);
  } catch (_) {
    // non-fatal — the feed still works on the existing token
  }
}

async function getMedia() {
  const token = process.env.IG_ACCESS_TOKEN;
  const userId = process.env.IG_USER_ID || 'me';

  if (!token) {
    return { error: 'IG_ACCESS_TOKEN is not set', posts: [] };
  }

  const url =
    'https://graph.instagram.com/' + userId + '/media' +
    '?fields=' + FIELDS +
    '&limit=' + LIMIT +
    '&access_token=' + encodeURIComponent(token);

  const res = await fetch(url);

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = (body && body.error && body.error.message) || '';
    } catch (_) {}
    // 190 = token expired or revoked; that's the one to watch for
    return { error: 'Instagram returned ' + res.status + '. ' + detail, posts: [] };
  }

  const body = await res.json();
  const posts = (body.data || [])
    .filter((p) => p.media_url || p.thumbnail_url)
    .map((p) => ({
      id: p.id,
      caption: p.caption || '',
      media_type: p.media_type,
      media_url: p.media_url,
      thumbnail_url: p.thumbnail_url || null,
      permalink: p.permalink,
      timestamp: p.timestamp,
    }));

  return { error: null, posts };
}

// ── Netlify handler ─────────────────────────────────────────────────────────
export async function handler() {
  const { error, posts } = await getMedia();

  if (process.env.IG_ACCESS_TOKEN) {
    await maybeRefresh(process.env.IG_ACCESS_TOKEN);
  }

  // Always answer 200 with an array. The front end degrades to a quiet
  // placeholder state on an empty list, which looks deliberate — whereas a 500
  // would show a broken section to a customer standing outside the shop.
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      // let the CDN serve it; refresh in the background after it goes stale
      'Cache-Control': 'public, max-age=300, s-maxage=' + CACHE_SECONDS +
                       ', stale-while-revalidate=86400',
    },
    body: JSON.stringify({
      data: posts,
      ...(error ? { note: error } : {}),
    }),
  };
}
