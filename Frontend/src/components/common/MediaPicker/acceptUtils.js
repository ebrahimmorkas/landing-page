/**
 * True when the file matches a native `accept` string: extensions ('.png'),
 * MIME types ('image/png') or wildcards ('image/*'). An empty accept allows all.
 * (The browser's file dialog filters by accept, but drag & drop doesn't.)
 */
export const matchesAccept = (file, accept) => {
  if (!accept) return true;
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  return accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
      return type === token;
    });
};

/** ['jpg', 'png'] -> '.jpg,.png' (for `accept`). */
export const formatsToAccept = (formats = []) => formats.map((format) => `.${format}`).join(',');

/** Megabytes -> bytes (for maxSize). */
export const megabytesToBytes = (mb) => Math.floor(Number(mb) * 1024 * 1024);
