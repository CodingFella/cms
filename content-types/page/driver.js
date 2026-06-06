export default function driver(entry, context) {
  return {
    ...entry,
    canonicalUrl: `${context.siteConfig.site.baseUrl}${context.meta.path || '/'}`,
  };
}
