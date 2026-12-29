# Story List

## Purpose
The newest stories on a subject, by themselves: publish a story with the right topic and it shows up.
Use it on the main page of a section, or in a sidebar as "Latest news".
For links to pages, use cards or buttons.

## Voice and tone
The heading says what kind of stories these are: "Ethics news", not "News".

## Field guidance

### heading
2 to 5 words.
Use `h2`, or `h3` when the list belongs to a heading above it.
The titles of the stories get the level below it, so nothing is skipped.
Leave it out only if the page's title already says what the list is.

### topics, departments, tags
IDs of terms that exist.
Fewer is better: each kind you add leaves out more stories.
Topics and departments include those below them.

### match
`any` fits most lists.
`all` is for the overlap of two subjects.

### section
The ID of a page, for a blog or department whose stories are below it.

### chosen
IDs of stories, only for a selection that someone keeps up by hand.
It turns off the choices above.

### style
`cards` for up to 12 stories that have photos.
`list` for an archive with summaries.
`links` in a sidebar.

### showDetails
On for news, where the date matters.
Off for features that stay interesting.

### count
3, 6 or 9 for cards, 10 to 20 for an archive, 3 to 5 in a sidebar.

### paging
On for an archive, off for "Latest news".

## Anti-patterns
- Don't put two lists with the same stories on a page.
- Don't use `cards` if most of the stories have no photo.
