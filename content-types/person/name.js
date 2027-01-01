// How a name is written. The page of a person and every list of people use it.

/** "Fr. Dat Tran, S.J." */
export const nameWithTitles = ({ prefix, title, suffix }) =>
  [[prefix, title].filter(Boolean).join(' '), suffix].filter(Boolean).join(', ');

/** "’28" for 2028, or '' */
export const shortYear = (year) => (year ? `’${String(year).slice(-2)}` : '');
