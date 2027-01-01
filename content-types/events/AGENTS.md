# Events

## Purpose
The next events of one department or school, on its main page or a page about its events.
They come from LiveWhale when the page is opened, so nobody types them here.

## Field guidance

### heading
"Upcoming Events", or with the department's name when the page has more than one list.
Leave it empty only when a heading right above already says it.

### eventsUrl
The address of a LiveWhale widget, such as https://events.scu.edu/live/widget/616.
Never make one up: the number says which events show, and LiveWhale has the list.

### style
`cards` on a main page, where a few events are one part of many.
`list` where the events are what the page is about, or when their texts are long.
Only the list shows photos.

### showAll and count
`showAll` shows all that the widget has, which LiveWhale decides and can be over a hundred.
Use it for a small list, such as the events of one series.
Otherwise leave it off and set `count`: `3` on a main page, `6` or more on a page that is only about events.

### linkLabel and linkUrl
The full calendar, so say which one.
It is also all that visitors have when the events can't be loaded, so leave it out only when another block right below has it.
A block has one link.
For several event blocks in a row, give it to the last one if all are from the same calendar.
If they are from different calendars, give each block its own heading and link.
- Good: "All Arts and Sciences events"
- Avoid: "More", "Click here"

## Anti-patterns
- Don't use it for one event, or for past ones. Write about those in text.
- Don't repeat the events in the text beside it; they change every day.
