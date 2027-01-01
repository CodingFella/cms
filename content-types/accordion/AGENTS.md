# Accordion

## Purpose
A collapsible list of titled sections, placed as a block inside pages. Common uses: FAQ sections, feature breakdowns, policy details, step-by-step instructions.

## Voice and tone
Match the page's voice. Accordion headings should be scannable questions or short noun phrases — the reader decides whether to expand based on the heading alone.

## Field guidance

### items
Each item has a heading, content (`body`), and openByDefault flag.

#### heading
Write as a question or short phrase. Front-load the keyword.
- Good: "How long does shipping take?"
- Good: "Battery life"
- Avoid: "Click here to learn about our shipping"
- Avoid: "Information" (too vague to scan)

#### body
A list of text and blocks, in the order they are read: `[{ "text": "<p>...</p>" }, { "type": "image", "fields": { ... } }]`.
Start with text that answers the heading directly in its first sentence, in 1-3 short paragraphs.
- Tags in text: p, h3, h4, h5, strong, em, a, ul, ol, li, blockquote, br.
- Blocks: `image`, `photo-grid`, `data-table`, `video` and `buttons`; follow the guide of each one.
- Use a subheading only when an item has several parts. It must be one level below the item's heading (h3 below an h2), without skipping any.
- Add a photo only when it shows something the text is about. To let text run around it, give it a `position` and put the text right after it.
- Use a `data-table` for values to compare, and never an image of a table.
- Link text must make sense by itself: "Read the refund policy", not "Click here".

#### openByDefault
Set to true for at most one item — the most important or most frequently asked. Leave the rest closed.

### style
What the items look like. Leave it at `lines` unless the accordion should stand out.
- `lines`: lines between the items. It works on every background.
- `white`: white cards. Only on a colored background: on a white page, closed cards can't be seen.
- `tinted`: cards in a light shade. Only on a white background, for the same reason.

Use the same style for all accordions of a page that are on the same background.

### allowMultipleOpen
Default false. Set to true when items are independent (e.g., product specs). Keep false when items form a sequence or when only one answer is relevant at a time (e.g., FAQ).
When true, visitors also get an "Expand all items" button, so never write one into the content.

## Anti-patterns
- Don't repeat the heading inside the body ("Q: How long? A: How long depends on...").
- Don't put long-form content in accordions. If the text of an item exceeds 3 paragraphs, it should be its own page section instead.
- Don't nest accordions inside accordion item bodies.
- Don't use accordions with fewer than 2 items. Use a plain text section instead.