-- Independent snapshots: replacing the personal archive must not remove list entries.
CREATE TABLE scenelog.film_lists (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL REFERENCES scenelog.profiles(user_id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 60),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'friends', 'public')),
  items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) <= 200),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX film_lists_owner_idx ON scenelog.film_lists(owner_id, updated_at DESC);
REVOKE ALL ON scenelog.film_lists FROM PUBLIC;
ALTER TABLE scenelog.film_lists ENABLE ROW LEVEL SECURITY;
