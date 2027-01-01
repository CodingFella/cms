# Display styles for cards, stories and people

"Cards", "Story List" and "People List" look the same on purpose.
The difference is where their content comes from:

- **Cards:** you write each one yourself.
- **Story List:** filled from the stories under "Collections". New ones show up by themselves.
- **People List:** filled from the people under "Collections", in the same way.

So first pick the block by its content, then pick how it looks.
If a story or person is already in a collection, use its list instead of typing a card: you then change it in one place.

## The styles

All three blocks have these:

- **Boxed:** a box around each item, with the photo on top. This is what you get without a choice.
- **No box, photos with a thin frame:** the same without the box, for items that read on from the text above them.
- **No box, photo beside the text:** for longer texts, or for people with their contact details.

These are only in some of them:

- **No box, round photo beside the text:** Cards and People List.
- **Colored tiles, photo and title only:** Cards.
- **Titles or names only:** Story List and People List.

## Why some styles are missing

A block only offers a style that its content always suits.

- **No round photos for stories:** their photos are mostly wide scenes, and a small circle cuts them off.
- **No tiles for stories and people:** a tile needs a photo, a short title and a link every time.
  A list fills itself, so some stories have no photo, and some people have no page to link to.
- **No titles only for cards:** that is a list of links, which you can write in the text of the page.

## The options

These work the same in all three:

- **At most per row:** from 1 to 4.
  Where there is less room, such as beside a sidebar or on a phone, fewer show by themselves.
  With photos beside the text, it is never more than two.
- **Photo size:** small or large, only for the style "No box, photo beside the text".

Each block also has some of its own:

- **Cards: "Photo shape".** Pick "Square, for faces" for photos of people, because a wide photo would cut off their heads.
  People lists always use square photos, and story lists wide ones.
- **Cards: "Button text" and "Button style".** A card has one link: the button if it has a text, else the heading.
  In a row the buttons line up at the bottom, however long the texts are.
  Tiles have no buttons, because the whole tile is a link.
- **Story List: "Show topic and date".**
- **People List: "Show".** A switch each for titles and degrees, class year, job title, department, email, phone, office, and text or summary.
  Only what someone has shows, so a list can have all of them on.
  Contact details read best in the two styles with the photo beside the text.
  "Titles or names only" shows nothing of what is below the name.

"Policy List" has styles of its own, because visitors use it to look something up.
So does "Program List", with a list from A to Z; its cards are the style "Boxed" from above.

## For developers

- **One template draws them all:** `templates/shared/partials/item-grid.hbs`, with its CSS under `.item-grid` in `assets/css/components.css`.
  A change there reaches all three blocks, and the cards of "Program List".
- **Each `driver.js` turns its own content into the same kind of item:** a title, link, photo, text and so on.
- **Each `schema.json` says which styles the block offers,** in the `values` and `labels` of its `style` field.
- **A test keeps them the same:** `sharedLooks.test.js` in `server/src/pipeline/__tests__/` has the names of the styles and the exceptions, with the reason for each.

To offer a style in one more block, add it to that block's schema and take it off the exceptions in the test.
Then update this note, the block's `AGENTS.md` and `CLAUDE.md`.
