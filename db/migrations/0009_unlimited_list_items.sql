-- List size is a user choice. Keep JSON shape validation without a movie-count cap.
ALTER TABLE scenelog.film_lists DROP CONSTRAINT film_lists_items_check;
ALTER TABLE scenelog.film_lists ADD CONSTRAINT film_lists_items_check
  CHECK (jsonb_typeof(items) = 'array');
