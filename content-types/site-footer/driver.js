export default function driver(entry, context) {
  // What the department hasn't filled in stays that of the layout.
  const department = entry.useDepartment && context.loadDepartment?.().footer;
  entry = { ...entry, ...department };
  return {
    ...entry,
    // With its three columns, a department's footer has four of the same width.
    evenColumns: !!department && entry.columns?.length === 3,
    year: new Date().getFullYear(),
  };
}
