# Person

## Purpose
The profile of someone who works, teaches or studies here.
It has its own page, unless `hasPage` is off, and shows by itself in every list of people that fits its departments, groups or section.
One person has one profile, also with positions in two departments.

## Voice and tone
In the third person, factual, and in the present tense for what they do now.
Use the pronouns in `pronouns`; without them, use the name or "they", and never guess.

## Field guidance

### title
The name as they use it, without titles such as "Dr.": "Ana de la Cruz".
It is the `h1`, so headings in the text start at `h2` and don't skip a level.

### hasPage
Off for someone about whom there are only a few lines, such as a student ambassador: they show in lists only.
Put those lines in `summary`, and leave `body` empty.
On for everyone with a biography, or with links that visitors need.

### sortName
Only if the last name has several words: "de la Cruz, Ana".

### parent
The section page they belong to, such as the list of a school's faculty.

### jobTitle
The main position: "Associate Professor".
Name the department in `departments`, not here.

### departments
IDs of the departments they belong to, the one of the job title first.
Use only terms that exist.

### positions
Positions besides the main one, such as "Director" of a center.

### groups
IDs of what they are here, such as faculty or staff.
Lists of people depend on it.

### image
The ID of a portrait in the media library.
Never make one up.

### summary
One or two sentences on who they are, for search engines and for lists that show summaries.
For someone without a page, it is all there is, so it can be longer, with a line for each fact.

### email, phone, office
Only what the public may know.
Never copy details that the phonebook shows only after signing in.

### links
A CV, a personal site or a publication profile.
The text names what opens: "Curriculum vitae", not "Link".

### body
A short biography first.
Then education, research, publications or awards, each below its own `h2`, as lists.

## Anti-patterns
- Don't repeat the job title or contact details in the body.
- Don't add headings with nothing below them.
- Don't make up degrees, publications or dates.
