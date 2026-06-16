# Rich Text Section

## Purpose
A block of formatted prose placed inside a page or container. The default home for body copy — explanations, articles, policy text, anything longer than a heading. When in doubt, body text belongs here, not in a hero or accordion.

## Voice and tone
Match the page's voice. Write for scanning: short paragraphs, meaningful subheadings, lists where they help. Lead each section with its point.

## Field guidance

### title
Internal label only. Use something descriptive for the editor list view: "Intro copy", "About the program", "Return policy". Not displayed on the page.

### body
The visible content. Use only the allowed tags: p, h2, h3, strong, em, a, ul, ol, li, blockquote.
- Start with the main point — don't bury it under throat-clearing.
- Break long passages with `h2`/`h3` subheadings so readers can scan.
- Use lists for steps or enumerations, not for every sentence.
- Keep paragraphs to 2–4 sentences.

### maxWidth
Controls the measure (line length) of the text column.
- `narrow` (default) — best for readability of long prose; ~70–80 characters per line.
- `wide` — for text that sits alongside other wide blocks or needs more room.
- `full` — edge to edge; use sparingly, usually only inside a styled container.

## Anti-patterns
- Don't use a rich text section for a single heading or a call to action — use a hero or cta-band.
- Don't paste unsanitized HTML; tags outside the allowlist are stripped on save.
- Don't set `full` width for long paragraphs — over-long lines hurt readability.
