// editor/src/utils/fieldErrors.js
//
// The server keys a nested field's message by dotted path ("items.1.heading").

/** Messages inside a field, keyed by the rest of their path ("1.heading"). */
export function nestedErrors(errors, name) {
  const prefix = `${name}.`;
  return Object.fromEntries(
    Object.entries(errors)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, message]) => [path.slice(prefix.length), message]),
  );
}

/** The names in a path, without the positions of items: "body title" for "body.2.title". */
const namesIn = (path) => path.filter((part) => !/^\d+$/.test(part)).join(' ');

/** The first message about an item of a list, with the label of the field that it is in. */
export function itemError(errors, fields) {
  const [first] = Object.entries(errors);
  if (!first) return undefined;
  const [name, ...path] = first[0].split('.');
  const inside = namesIn(path);
  return `${fields[name]?.label || name}${inside && `, ${inside}`}: ${first[1]}`;
}

/** A field's own message, or the first one inside it, saying where it is. */
export function fieldError(errors, name) {
  if (errors[name]) return errors[name];
  const [nested] = Object.entries(nestedErrors(errors, name));
  if (!nested) return undefined;
  const [index, ...path] = nested[0].split('.');
  return `Item ${Number(index) + 1}, ${namesIn(path)}: ${nested[1]}`;
}
