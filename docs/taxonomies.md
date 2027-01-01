# Taxonomies

A taxonomy is a set of terms that stories, people, policies and programs are tagged with, like categories and tags in WordPress.
You find them under "Taxonomies" in the sidebar.

- **Topics:** what a story or person is about.
- **Departments:** the school, department or office. Majors and minors have them too, but are programs, not terms.
- **Groups:** what someone is here, such as faculty or staff.
- **Policy areas:** the heading a policy is listed under. Each policy has one.
- **Policy categories:** what a policy covers, or the handbook it is part of. A policy can have several.
- **Tags:** free keywords, for what no topic fits.

Topics and departments can have others below them.
A list of "Ethics" then also shows what is tagged with a topic below it.

## Changing terms

Press a term to change it.
Terms have no drafts, so **a change is live right away**, everywhere the term is used.

- **Links to:** the page that a topic's name leads to on stories and people.
  Without one, stories don't show the topic, and people show it as plain text.
- **Links to a page here, or to another address:** the same for a department, on people, policies and the pages of programs.
  Use the address for a department whose page is on another site; it only counts without a page here.
- **Contact details:** departments can also have a location, an email and a phone number.
  Policies show them for each office that is responsible.
- **Merge into:** everything with this term gets the other one instead.
  Use it for doubles such as "AI" and "Artificial intelligence".
  It can't be undone.
- **Delete:** only for a term that nothing uses.
  Merge the others.

Editors and admins can do all of this.
Contributors can only add tags, by typing a new one in a story.

## Adding a taxonomy

The taxonomies themselves are in the file `taxonomies.json`, because the design of the site depends on them.
A developer adds one there and gives it a field in a content type.
