// The operator configures approved hosts outside founder intake. Link-outs are never fetched.
export function hasConsent(item) {
  return typeof item?.consentRef === 'string' && Boolean(item.consentRef.trim()) && !item.withdrawn;
}

function destination(item) {
  if (!hasConsent(item) || typeof item.url !== 'string' || item.url.length > 1024) return null;
  try {
    const url = new URL(item.url);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (!url.hostname.includes('.') || /(?:^\d|^\[|\.local$|\.localhost$|\.$)/i.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

export function approvedSocialHosts(sample, configured = '') {
  return new Set(sample ? ['social.example'] : configured.toLowerCase().split(',').map(host => host.trim()).filter(Boolean));
}

export function listingExtras(row, socialHosts) {
  const extras = {};
  for (const field of ['founderNote', 'openingOffer']) {
    const item = row[field];
    if (hasConsent(item) && typeof item.text === 'string' && item.text.trim() && item.text.length <= 600) {
      extras[field] = item.text.trim();
    }
  }
  const review = destination(row.review);
  if (review) extras.reviewUrl = review.href;
  const links = new Set();
  for (const item of Array.isArray(row.social) ? row.social : []) {
    const url = destination(item);
    if (url && socialHosts.has(url.hostname)) links.add(url.href);
  }
  if (links.size) extras.socialUrls = [...links];
  return extras;
}
