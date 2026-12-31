-- How to reach a term that is an office. Used by taxonomies with "contact": true,
-- so that a new phone number is changed once and not on every page with it.
-- `url` is for an office without a page here (page_id).

ALTER TABLE terms ADD COLUMN url TEXT NOT NULL DEFAULT '';
ALTER TABLE terms ADD COLUMN location TEXT NOT NULL DEFAULT '';
ALTER TABLE terms ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE terms ADD COLUMN phone TEXT NOT NULL DEFAULT '';
