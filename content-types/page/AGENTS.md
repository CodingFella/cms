# Page

## Purpose
A URL-bearing page on the site. Pages compose blocks in a 12-column grid.

## Field guidance

### body
The main content.

### sidebar
What visitors look up beside the main content: hours, contacts, related links, a video.
The section's own pages don't belong here: the section navigation lists them.
Keep it short, because it is about a third of the page wide and comes after the main content on phones.
Pages below that use the same sidebar show it too, so only add what fits all of them.

### sidebarType
What the sidebar shows.
Leave it empty to follow the layout, which fits most pages.

- `inherit`: the sidebar of the page above, with this page's `sidebar` below it
- `menu`: the section navigation, with this page's `sidebar` below it
- `content`: only this page's `sidebar`
- `none`: no sidebar, for pages that need the full width

### title
The headline at the top of the page, and its name in breadcrumbs, search results and browser tabs.
Never repeat it in `body`, neither as a heading nor in a Hero Banner.

### summary
What the page offers, for search results and shared links; it doesn't show on the page.
One or two sentences of about 150 characters, because search engines cut off longer ones.
Say what is special about this page, and don't just repeat the title.

### showTitle
Leave it unset: the title then shows at the top, unless the page opens with a banner whose headline is an `h1`.
Use `false` only if something else at the top already says what the page is.

### breadcrumbs
Leave it unset: pages in a section and pages with a sidebar then have them.
Use `false` only for a page that has to stand on its own, such as the main page of a department.

### sectionMenu
Turn it on for the main page of a section, such as Academics.
That page and all pages below it then show the navigation of the section.

### hideFromMenu
For pages that visitors reach from another page, such as news stories.
It also hides the pages below.

### menuLabel
A shorter name for the navigation, only if the title is too long for it.
