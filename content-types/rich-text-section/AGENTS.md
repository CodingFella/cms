# Rich Text Section

## Purpose
A block of formatted prose placed on a page. The default home for body copy — explanations, articles, policy text, anything longer than a heading. When in doubt, body text belongs here, not in a hero or accordion.

## Voice and tone
Match the page's voice. Write for scanning: short paragraphs, meaningful subheadings, lists where they help. Lead each section with its point.

## Field guidance

### body
The visible content. Use only the allowed tags: p, h2, h3, strong, em, a, ul, ol, li, blockquote.
- Start with the main point — don't bury it under throat-clearing.
- Break long passages with `h2`/`h3` subheadings so readers can scan.
- Use lists for steps or enumerations, not for every sentence.
- Keep paragraphs to 2–4 sentences.

#### Lead text
A paragraph with `<p class="lead">` is shown in larger type.
Use it for the opening of a page, to say what the page is about, so a visitor can tell whether they are in the right place.
- One or two sentences, under 60 words, plain and confident.
- Don't repeat the headline or the hero's subhead.
- Put it on whole paragraphs outside of lists and quotes, or on a whole list: `<ul class="lead">`, never on its items.

#### Lists without bullets
`<ul class="list-none">` leaves out the bullets, and screen readers still announce a list.
Use it for short items that already look apart, such as an index of links.
Keep the bullets when items wrap, because they show where the next one starts.

#### Lists in columns
`<ul class="list-columns-2">` or `list-columns-3` (also on `ol`) puts the items of a list in columns, which phones show below each other.
Use it for an index of about ten or more short items that visitors scan for one name, such as offices, in alphabetical order.
Don't use it for sentences.
Use three columns only for names of one to three words, because longer ones wrap.
A list in columns is as wide as the page, also in a `narrow` section.

### align
- `left` (default) - for nearly all text.
- `center` - only for a short introduction: a heading with one or two sentences below it, or a line above cards or a photo.
Never center several paragraphs: without a straight left edge, long text is hard to read.
Lists and quotes stay on the left in a centered section.

### maxWidth
Controls the measure (line length) of the text column.
- `narrow` (default) — best for readability of long prose; ~70–80 characters per line.
- `wide` — for text that sits alongside other wide blocks or needs more room.
- `full` — edge to edge; use sparingly, because long lines are hard to read.

## Anti-patterns
- Don't use lead text more than once per page, or to make ordinary text stand out.
- Don't use lead text as a heading: screen readers don't list it as one. Use h2 or h3.
- Don't use a rich text section for a single heading or a call to action — use a hero or cta-band.
- Don't paste unsanitized HTML; tags outside the allowlist are stripped on save.
- Don't set `full` width for long paragraphs — over-long lines hurt readability.
