# Accordion

## Purpose
A collapsible list of titled sections, placed as a block inside pages. Common uses: FAQ sections, feature breakdowns, policy details, step-by-step instructions.

## Voice and tone
Match the page's voice. Accordion headings should be scannable questions or short noun phrases — the reader decides whether to expand based on the heading alone.

## Field guidance

### title
Internal label only. Use something descriptive for the editor list view: "Shipping FAQ", "Return Policy Details", "Setup Steps". Not displayed on the page.

### items
Each item has a heading, body, and openByDefault flag.

#### heading
Write as a question or short phrase. Front-load the keyword.
- Good: "How long does shipping take?"
- Good: "Battery life"
- Avoid: "Click here to learn about our shipping"
- Avoid: "Information" (too vague to scan)

#### body
1–3 short paragraphs. Answer the heading directly in the first sentence. Use allowed tags only: p, strong, em, a, ul, ol, li.

#### openByDefault
Set to true for at most one item — the most important or most frequently asked. Leave the rest closed.

### allowMultipleOpen
Default false. Set to true when items are independent (e.g., product specs). Keep false when items form a sequence or when only one answer is relevant at a time (e.g., FAQ).

## Anti-patterns
- Don't repeat the heading inside the body ("Q: How long? A: How long depends on...").
- Don't put long-form content in accordions. If the body exceeds 3 paragraphs, it should be its own page section instead.
- Don't nest accordions inside accordion item bodies.
- Don't use accordions with fewer than 2 items. Use a plain text section instead.