export default function driver(entry, context) {
  return {
    ...entry,
    formattedPrice: `$${Number(entry.price).toFixed(2)}`,
    canonicalUrl: `${context.siteConfig.site.baseUrl}/product/${context.meta.slug}`
  };
}