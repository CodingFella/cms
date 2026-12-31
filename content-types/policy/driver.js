import path from 'node:path';

export default function driver(entry, context) {
  // The page above lists the policies, and can filter them by category.
  const index = path.posix.dirname(context.meta.path || '/');
  // A month without a day is "2026-03" for browsers.
  const machineDate = (date) => (entry.monthOnly ? date?.slice(0, 7) : date);
  return {
    ...entry,
    id: context.meta.id,
    offices: context.loadTerms(entry.departments),
    categories: context
      .loadTerms(entry.categories)
      .map(({ name, slug }) => ({ name, url: `${index}?category=${slug}` })),
    dates: [
      { label: 'Effective Date', date: entry.effectiveDate },
      { label: 'Last Revision', date: entry.revisedDate },
    ]
      .filter(({ date }) => date)
      .map(({ label, date }) => ({ label, date, machine: machineDate(date) })),
  };
}
