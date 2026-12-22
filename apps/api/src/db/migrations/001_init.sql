-- btree_gist lets one GiST index combine "same room" (=) with "time ranges overlap" (&&).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'employee' CHECK (role IN ('employee', 'admin')),
  time_zone     text NOT NULL DEFAULT 'UTC',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rooms (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  floor      int  NOT NULL,
  capacity   int  NOT NULL CHECK (capacity > 0),
  equipment  text[] NOT NULL DEFAULT '{}',
  blocked    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rooms_name_unique ON rooms (lower(name));

CREATE TABLE bookings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id     uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  series_id   uuid,
  title       text NOT NULL,
  description text,
  attendees   int  NOT NULL CHECK (attendees > 0),
  start_time  timestamptz NOT NULL,
  end_time    timestamptz NOT NULL,
  -- Half-open [start, end) so back-to-back bookings are allowed.
  during      tstzrange GENERATED ALWAYS AS (tstzrange(start_time, end_time, '[)')) STORED,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  -- The database itself refuses two overlapping bookings for one room, even under concurrent requests.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, during WITH &&)
);
CREATE INDEX bookings_owner_start ON bookings (owner_id, start_time);
CREATE INDEX bookings_series ON bookings (series_id) WHERE series_id IS NOT NULL;
