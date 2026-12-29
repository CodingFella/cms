# Container

## Purpose
A styling wrapper that groups blocks with consistent visual formatting. Containers provide padding, background color, and max-width without editors touching CSS.

## Field guidance
- **padding**: Controls inner spacing. Use "medium" as default for most sections.
- **background**: Sets the section background. "none" inherits from parent.
- **maxWidth**: Controls content width. "wide" for most content, "narrow" for text-heavy sections, "full" for edge-to-edge.
- **grid**: The inner composition grid. Accepts hero, rich-text-section, image, cards, buttons and accordion blocks, and nested containers.

## Anti-patterns
- Don't nest more than two containers deep — it creates confusing editor UX.
- Don't use a container with all default values — it adds markup with no visual effect.