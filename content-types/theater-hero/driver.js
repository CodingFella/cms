export default function driver(entry, context) {
  return {
    ...entry,
    id: context.meta.id,
    videoTitle: entry.videoTitle || 'Video',
    videoPlayer: context.siteConfig.videoPlayer,
  };
}
