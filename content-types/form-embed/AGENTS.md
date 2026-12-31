# Embedded Form

## Purpose
A form that lives in another service, such as Qualtrics, filled in without leaving the page.
Only services listed under `formHosts` in `site.config.json` show on the page; for any other, the block is a button that leads there.

## Before you add one
- The form itself has to meet WCAG 2.2 AA: every question has a label, errors are in text, and all of it works with the keyboard. Qualtrics has a check for this ("ExpertReview").
- Say above the block what the form is for, and who will answer.

## Field guidance

### title
What the form is for, such as "Become an institutional partner".
Screen readers announce it before the form, so don't leave it at "Form".

### url
The address people would get to share the form.
Never make one up.

### linkLabel
It has to make sense by itself: "Open the partner form on a page of its own".

### size
The smallest one that shows the first page of the form without scrolling inside it.

## Anti-patterns
- Don't use it for a video, a map or a payment.
- Don't put it in a sidebar, or two of them on one page.
- Don't write "fill in the form on the right".
