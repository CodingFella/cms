# Policy List

## Purpose
The policies of an area, category or office, by title: publish a policy with the right terms and it shows up.
For an index of all policies, use one list with `groupBy` and `filters`.

## Voice and tone
The heading names the area: "Risk Management", not "Policies".

## Field guidance

### heading
1 to 5 words.
Use `h2`, or `h3` when the list belongs to a heading above it.
The titles of the policies get the level below it, so nothing is skipped.
Leave it out only if the page's title already says what the list is.

### areas, categories, departments
IDs of terms that exist.
One area is the usual choice.

### match
`any` fits most lists.
A policy has one area, so `all` with two areas finds nothing.

### section
The ID of a page, for the policies below it.

### chosen
IDs of policies, only for a selection that someone keeps up by hand.
It turns off the choices above.

### groupBy
- `none` (default) - one list.
- `area` - a heading for each area. Best for an index.
- `letter` - a heading for each first letter, for visitors who know the name.
A list with groups or filters shows all its policies, so `count` and `paging` do nothing.

### filters
Lets visitors narrow the list down by keyword and by category, or by letter if it is grouped by letter.
Only for the one list that a page is about, not for short lists or in a sidebar.

### style
`cards` for an index.
`list` if the policies have summaries.
`links` for many titles in little space.

### count
As many as the area has; 24 fits most.

### paging
Keep it on, or those after the last one can't be found.

## Anti-patterns
- Don't list policies by hand in text: the list keeps itself up to date.
