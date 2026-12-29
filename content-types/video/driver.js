const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'];

/** The ID of the video a YouTube link leads to, or null for any other link. */
function videoId(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  let id;
  if (url.hostname === 'youtu.be') {
    id = url.pathname.slice(1);
  } else if (HOSTS.includes(url.hostname)) {
    id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
  }
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

export default function driver(entry, context) {
  const id = videoId(entry.url);
  // The address is put together here, so a link to anywhere else shows nothing.
  // On this host, YouTube sets no cookies until the video plays.
  return { ...entry, embedUrl: id && `https://www.youtube-nocookie.com/embed/${id}` };
}
