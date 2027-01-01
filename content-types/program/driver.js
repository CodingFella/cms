const OFFERED = { both: 'Major and minor', major: 'Major', minor: 'Minor' };

export default function driver(entry, context) {
  return {
    ...entry,
    offered: OFFERED[entry.offeredAs],
    departments: context.loadTerms(entry.departments),
  };
}
