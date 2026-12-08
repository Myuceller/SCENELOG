-- Existing shared movies remain recommendations; lists have no movie category.
ALTER TABLE scenelog.group_shares ADD COLUMN movie_category text;
UPDATE scenelog.group_shares SET movie_category = 'recommendation' WHERE movie IS NOT NULL;
-- Older app versions do not send a category when sharing a movie.
CREATE FUNCTION scenelog.default_group_movie_category() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.movie IS NOT NULL AND NEW.movie_category IS NULL THEN
    NEW.movie_category := 'recommendation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER group_movie_category_default BEFORE INSERT ON scenelog.group_shares
  FOR EACH ROW EXECUTE FUNCTION scenelog.default_group_movie_category();
ALTER TABLE scenelog.group_shares ADD CONSTRAINT group_shares_movie_category_check
  CHECK ((movie IS NULL AND movie_category IS NULL) OR
         (movie IS NOT NULL AND movie_category IS NOT NULL AND movie_category IN ('recommendation', 'watchlist', 'watched')));
ALTER TABLE scenelog.group_shares ADD CONSTRAINT group_shares_group_id_id_key UNIQUE (group_id, id);

-- One ongoing choice per member in each group; deleting a candidate removes its votes.
CREATE TABLE scenelog.group_movie_votes (
  group_id uuid NOT NULL,
  user_id text NOT NULL,
  share_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id),
  FOREIGN KEY (group_id, user_id) REFERENCES scenelog.group_members(group_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (group_id, share_id) REFERENCES scenelog.group_shares(group_id, id) ON DELETE CASCADE
);
CREATE INDEX group_movie_votes_share_idx ON scenelog.group_movie_votes(group_id, share_id);
REVOKE ALL ON scenelog.group_movie_votes FROM PUBLIC;
ALTER TABLE scenelog.group_movie_votes ENABLE ROW LEVEL SECURITY;
