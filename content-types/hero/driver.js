/** The address of a video file, or null for a link that can't be one. */
function videoFile(link) {
  try {
    const { protocol, pathname, href } = new URL(link);
    return protocol === 'https:' && /\.mp4$/i.test(pathname) ? href : null;
  } catch {
    return null;
  }
}

export default function driver(entry, context) {
  return {
    ...entry,
    video: videoFile(entry.videoUrl),
    // Without a photo there is nothing to put the text on.
    isCentered: !!entry.image && entry.textPosition === 'center',
  };
}
