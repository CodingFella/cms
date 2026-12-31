// Beside text it takes up to 40% of the width, which components.css sets.
const FLOATED_SIZES = '(min-width: 48rem) 28rem, 100vw';

export default function driver(entry, context) {
  return { ...entry, sizes: context.isFloated ? FLOATED_SIZES : undefined };
}
