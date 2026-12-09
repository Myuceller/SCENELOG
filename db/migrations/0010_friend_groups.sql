CREATE TABLE scenelog.friend_groups (
  id uuid PRIMARY KEY, name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  owner_id text NOT NULL REFERENCES scenelog.profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE scenelog.group_members (
  group_id uuid NOT NULL REFERENCES scenelog.friend_groups(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES scenelog.profiles(user_id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('invited','member')),
  invited_by text NOT NULL REFERENCES scenelog.profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(group_id,user_id)
);
CREATE INDEX group_members_user_idx ON scenelog.group_members(user_id,status);
CREATE TABLE scenelog.group_shares (
  id uuid PRIMARY KEY, group_id uuid NOT NULL REFERENCES scenelog.friend_groups(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES scenelog.profiles(user_id) ON DELETE CASCADE,
  movie jsonb, list_id uuid REFERENCES scenelog.film_lists(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '' CHECK (length(note)<=200), created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((movie IS NOT NULL) <> (list_id IS NOT NULL))
);
CREATE INDEX group_shares_group_idx ON scenelog.group_shares(group_id,created_at DESC);
CREATE UNIQUE INDEX group_shares_list_idx ON scenelog.group_shares(group_id,list_id) WHERE list_id IS NOT NULL;
REVOKE ALL ON scenelog.friend_groups,scenelog.group_members,scenelog.group_shares FROM PUBLIC;
ALTER TABLE scenelog.friend_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE scenelog.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE scenelog.group_shares ENABLE ROW LEVEL SECURITY;
