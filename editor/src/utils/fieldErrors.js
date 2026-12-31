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

/** A field's own message, or the first one inside it, saying where it is. */
export function fieldError(errors, name) {
  if (errors[name]) return errors[name];
  const [nested] = Object.entries(nestedErrors(errors, name));
  if (!nested) return undefined;
  const [index, ...path] = nested[0].split('.');
  return `Item ${Number(index) + 1}, ${path.join(' ')}: ${nested[1]}`;
}
