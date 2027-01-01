// server/src/import/names.js
// Other systems have one text for a name, with titles, degrees and a class year in it.
// A person here has a field for each.

const PREFIX = /^((?:Fr|Rev|Dr|Prof|Sr)\.|Father|Sister|Professor)\s+(?=\S)/;
// Short ones without dots could be a last name, such as "Ma", so those need a comma.
const DOTTED = String.raw`Ph\.\s?D\.?|Ed\.\s?D\.?|J\.\s?D\.?|M\.\s?D\.?|M\.\s?B\.\s?A\.?|M\.\s?F\.\s?A\.?|M\.\s?[AS]\.?|S\.\s?J\.?|Esq\.?`;
const SUFFIX = new RegExp(String.raw`^(.*[^\s,])(?:,\s*|\s+)(${DOTTED}|PhD|EdD|MBA|MFA)$`);
const SHORT_SUFFIX = /^(.*[^\s,]),\s*(JD|MD|MA|MS|SJ)$/;
const YEAR = /^(.*[^\s,])(?:,\s*|\s+|(?<=[A-Z.]))(?:['‘’]\s?(\d\d)|Class of (\d{4}))$/;
const YEARS_AHEAD = 8; // how far off the class of a new student can be

const fullYear = (digits) => {
  const now = new Date().getFullYear();
  const year = Math.floor(now / 100) * 100 + Number(digits);
  return year > now + YEARS_AHEAD ? year - 100 : year;
};

/** The year in "2028", "’28" or "Class of 2028", or null for anything else. */
export function readYear(text) {
  const [, long, short] = text.trim().match(/^(?:Class of\s+)?(?:(\d{4})|['‘’]?\s?(\d\d))$/i) || [];
  return long ? Number(long) : short ? fullYear(short) : null;
}

/**
 * Takes a name apart: "Fr. Dat Tran, S. J." or "Ann Lee MBA'76".
 * The name of a couple stays as it is, because a year in it belongs to one of them.
 * @returns {{ title: string, prefix?: string, suffix?: string, classYear?: number }}
 */
export function splitName(name) {
  const whole = { title: name };
  if (/\s(and|&)\s/.test(name)) return whole;
  const [, beforeYear, short, long] = name.match(YEAR) || [];
  let title = beforeYear ?? name;
  const suffixes = [];
  for (let match; (match = title.match(SUFFIX) || title.match(SHORT_SUFFIX)); title = match[1]) {
    suffixes.unshift(match[2].replace(/\.\s/g, '.'));
  }
  const [found, prefix] = title.match(PREFIX) || [];
  title = title.slice(found?.length || 0);
  // With another year in it, this is no name that we know how to read.
  if (/\d/.test(title)) return whole;
  return {
    title,
    ...(prefix && { prefix }),
    ...(suffixes.length && { suffix: suffixes.join(', ') }),
    ...((short || long) && { classYear: long ? Number(long) : fullYear(short) }),
  };
}
