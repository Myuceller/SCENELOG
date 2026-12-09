-- The group photo is shared with members; each member's override is private to them.
ALTER TABLE scenelog.friend_groups ADD COLUMN default_photo bytea;
ALTER TABLE scenelog.group_members ADD COLUMN personal_photo bytea;
ALTER TABLE scenelog.friend_groups ADD CONSTRAINT group_default_photo_size CHECK (octet_length(default_photo) <= 400000);
ALTER TABLE scenelog.group_members ADD CONSTRAINT group_personal_photo_size CHECK (octet_length(personal_photo) <= 400000);
