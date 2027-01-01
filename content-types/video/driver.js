const YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'];

/** The ID of the video a YouTube link leads to, or null for any other link. */
function youtubeId(url) {
  let id;
  if (url.hostname === 'youtu.be') {
    id = url.pathname.slice(1);
  } else if (YOUTUBE.includes(url.hostname)) {
    id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
  }
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

/**
 * The same for Vimeo, also with the code of an unlisted video:
 * vimeo.com/123/abc or player.vimeo.com/video/123?h=abc.
 */
function vimeoId(url) {
  if (!['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(url.hostname)) return null;
  const [, id, code] = url.pathname.match(/(?:^|\/)(\d{6,})(?:\/([\da-f]+))?\/?$/) || [];
  const hash = code || url.searchParams.get('h');
  return id ? { id, hash: /^[\da-f]+$/.test(hash || '') ? hash : null } : null;
}

/** The address of the player, put together here, so that a link to anywhere else shows nothing. */
function embedUrl(link) {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  // On this host, YouTube sets no cookies until the video plays.
  const youtube = youtubeId(url);
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube}`;
  // With dnt, Vimeo doesn't follow visitors. The others leave out its label on the video,
  // which is often the name of a file.
  const vimeo = vimeoId(url);
  return vimeo && `https://player.vimeo.com/video/${vimeo.id}?dnt=1&title=0&byline=0&portrait=0${vimeo.hash ? `&h=${vimeo.hash}` : ''}`;
}

export default function driver(entry) {
  return { ...entry, embedUrl: embedUrl(entry.url) };
}
