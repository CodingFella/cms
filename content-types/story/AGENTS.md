# Story

## Purpose
News, a blog post or a feature with a date.
It has its own page, and shows by itself in every list of stories that fits its topics, departments, tags or section.
Text that doesn't get old belongs on a page instead.

## Voice and tone
Say what happened and why it matters to the reader in the first sentence.
Name people with their full name and role the first time.

## Field guidance

### title
Up to 90 characters, in sentence case, that make sense without the photo or the section.
It is the `h1`, so headings in the text start at `h2` and don't skip a level.

### parent
The section page it belongs to, which should have a list of its stories.

### publishDate
The day it goes public, such as `2026-05-31`.
A date in the past is right for older stories.

### endDate
Only for what is no longer of use after a day, such as a call for applications.

### summary
One or two sentences, under 200 characters, that don't repeat the title.
It shows in lists, search results and shared links, but not on the story's own page.
So the text must make sense without it.

### image
The ID of an image in the media library.
Never make one up.
Its text alternative is in the media library; don't describe the photo in the caption again.

### caption
Who or what the photo shows, and the photographer.

### photoPosition
Where the story's own page shows the photo; lists always show it.
- `right`: half the width, with the text around it. It fits most photos, above all portraits.
- `top`: above the text and as wide as its file allows, for wide photos with details worth seeing.
- `none`: when the text has the same photo already.

### authors
IDs of people on this site.
Never make one up.

### byline
Authors without a page here: "Ana Silva '19".
Leave out "By".

### topics
IDs of one to three terms, the most fitting one first.
Use only terms that exist.

### departments
IDs of the school or department it is about or comes from.

### tags
Only for words that a list on the site uses, or will use.

### related
IDs of up to three stories that a reader of this one would open next.

### externalUrl
For a story whose full text is on another site.
Then the body is a short introduction, or empty.
With an empty one, the story only shows in lists, which lead to the other site.

### body
Short paragraphs, with an `h2` every three to five of them.
Link text names where the link goes, not "click here".
A video needs captions.

## Anti-patterns
- Don't put the title, date or author in the body again.
- Don't refer to a place on the page, such as "the photo on the right".
- Don't make up quotes, names or numbers.
