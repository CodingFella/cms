-- Stories that follow one of the news site (models/newsCopies.js): at which address, the
-- photo there that the one here is a copy of, and when it was last changed there.
CREATE TABLE news_copies (
  entry_id TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  photo TEXT,
  modified TEXT
);
