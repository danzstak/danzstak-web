CREATE TYPE event_kind   AS ENUM ('club_night','concert','festival','other');
CREATE TYPE match_state  AS ENUM ('unmatched','suggested','matched','unknown','unreleased','unofficial_edit');
CREATE TYPE filing_state AS ENUM ('preparing','ready','downloaded','marked_filed','acknowledged','rejected','expired');

-- One row per night. venue_key points at DANZSTAK-VenueDirectory (DynamoDB).
CREATE TABLE venue_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_key      text,                       -- null when the venue was typed in
  booking_ref    text,                       -- gig calendar key: "venue:…" or "own:…"
  venue_name     text NOT NULL,
  address_line   text NOT NULL,
  city           text NOT NULL,
  postcode       text,
  country        char(2) NOT NULL CHECK (country = upper(country)),
  event_date     date NOT NULL,              -- the date the night started
  event_name     text,
  kind           event_kind NOT NULL,
  promoter_name  text,
  licensee_name  text,                       -- who holds the music licence, if known
  recognition    text NOT NULL DEFAULT 'unknown'
                 CHECK (recognition IN ('monitored','not_monitored','unknown')),
  created_by     text NOT NULL,              -- DanzStak member id
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON venue_events (venue_key, event_date);

CREATE TABLE setlists (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id       uuid NOT NULL REFERENCES venue_events,
  owner_member   text NOT NULL,
  act_type       text NOT NULL CHECK (act_type IN ('dj','band','live_electronic')),
  source_format  text NOT NULL CHECK (source_format IN
                 ('rekordbox_txt','rekordbox_xml','serato_csv','traktor_nml','engine','photo','typed')),
  source_sha256  char(64),                   -- the raw file is deleted after parsing
  visibility     text NOT NULL DEFAULT 'private'
                 CHECK (visibility IN ('private','venue','public')),
  name_dj_to_writers boolean NOT NULL DEFAULT false,
  confirmed_at   timestamptz,                -- "This is what I played"
  content_hash   char(64),                   -- set on confirm; any later edit clears both
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK ((confirmed_at IS NULL) = (content_hash IS NULL))
);

-- B2B sets: one setlist, several DJs, each confirms.
CREATE TABLE setlist_performers (
  setlist_id     uuid NOT NULL REFERENCES setlists ON DELETE CASCADE,
  performer_name text NOT NULL,
  member_id      text,
  society        text,                       -- e.g. 'BUMA', 'PRS'
  confirmed_at   timestamptz,
  PRIMARY KEY (setlist_id, performer_name)
);

-- The recording.
CREATE TABLE canonical_tracks (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  isrc           char(12) UNIQUE CHECK (isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'),
  artist_credit  text NOT NULL,
  title          text NOT NULL,
  version_title  text,                       -- "Extended Mix", "X Remix"
  label          text,
  duration_ms    integer CHECK (duration_ms > 0),
  mb_recording   uuid,
  source         text NOT NULL,              -- where the data came from
  checked_at     timestamptz NOT NULL
);

-- The composition: what the writers' societies pay on.
CREATE TABLE works (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  iswc   char(11) UNIQUE CHECK (iswc ~ '^T[0-9]{10}$'),
  title  text NOT NULL,
  source text NOT NULL
);
CREATE TABLE track_works (
  track_id uuid NOT NULL REFERENCES canonical_tracks,
  work_id  uuid NOT NULL REFERENCES works,
  PRIMARY KEY (track_id, work_id)
);
CREATE TABLE work_parties (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id    uuid NOT NULL REFERENCES works,
  name       text NOT NULL,
  role       text NOT NULL CHECK (role IN ('writer','publisher')),
  ipi        varchar(11) CHECK (ipi ~ '^[0-9]{9,11}$'),
  society    text,
  share_bp   integer CHECK (share_bp BETWEEN 0 AND 10000),  -- 10000 = 100%
  source     text NOT NULL,
  verified   boolean NOT NULL DEFAULT false  -- false shows as "please check"
);

CREATE TABLE setlist_tracks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setlist_id   uuid NOT NULL REFERENCES setlists ON DELETE CASCADE,
  position     integer NOT NULL CHECK (position > 0),
  raw_text     text NOT NULL,                -- kept exactly as it arrived
  artist       text,
  title        text,
  version      text,
  started_at   timestamptz,
  play_seconds integer CHECK (play_seconds >= 0),
  was_played   boolean NOT NULL DEFAULT true, -- false = loaded or cued only
  hide_title   boolean NOT NULL DEFAULT false, -- private dubplate: never exported
  played_by    text,                         -- performer_name in a B2B
  performance  text NOT NULL DEFAULT 'recording'
               CHECK (performance IN ('recording','live_own','live_cover')),
  track_id     uuid REFERENCES canonical_tracks,
  work_id      uuid REFERENCES works,        -- a song played live has no recording
  state        match_state NOT NULL DEFAULT 'unmatched',
  confidence   numeric(4,3) CHECK (confidence BETWEEN 0 AND 1),
  match_method text,
  decided_by   text,                         -- 'auto', member id or reviewer id
  UNIQUE (setlist_id, position),
  CHECK (state <> 'matched' OR track_id IS NOT NULL OR work_id IS NOT NULL)
);
CREATE INDEX ON setlist_tracks (track_id);

-- Venue or promoter confirmation, tied to one exact version of the list.
CREATE TABLE event_cosigns (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setlist_id   uuid NOT NULL REFERENCES setlists ON DELETE CASCADE,
  signer_role  text NOT NULL CHECK (signer_role IN ('venue','promoter','licensee')),
  token_hash   char(64) NOT NULL UNIQUE,
  expires_at   timestamptz NOT NULL,
  content_hash char(64) NOT NULL,
  signer_name  text,
  decision     text CHECK (decision IN ('confirmed','corrected','declined')),
  decided_at   timestamptz
);

-- Society rules live in data, each with its source and check date.
CREATE TABLE society_routes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  society       text NOT NULL,
  country       char(2) NOT NULL,
  filer_role    text NOT NULL CHECK (filer_role IN ('performer','writer','organiser')),
  scope         text NOT NULL CHECK (scope IN ('all_tracks','own_works')),
  event_kinds   event_kind[] NOT NULL,
  deadline_days integer,
  export_format text NOT NULL,
  portal_url    text NOT NULL,
  source_url    text NOT NULL,
  checked_on    date NOT NULL,
  active        boolean NOT NULL DEFAULT false,
  UNIQUE (society, country, filer_role, scope)
);

CREATE TABLE pro_submissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setlist_id    uuid NOT NULL REFERENCES setlists,
  route_id      uuid NOT NULL REFERENCES society_routes,
  filer_member  text NOT NULL,
  ticked_at     timestamptz NOT NULL,        -- the filer chose this society
  content_hash  char(64) NOT NULL,
  file_sha256   char(64),
  deadline_on   date,
  state         filing_state NOT NULL DEFAULT 'preparing',
  society_ref   text,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (setlist_id, route_id, filer_member)
);
CREATE TABLE pro_submission_tracks (
  submission_id    uuid NOT NULL REFERENCES pro_submissions ON DELETE CASCADE,
  setlist_track_id uuid NOT NULL REFERENCES setlist_tracks,
  included         boolean NOT NULL,
  reason           text,                     -- why a line was left out
  PRIMARY KEY (submission_id, setlist_track_id)
);

CREATE TABLE track_claims (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id    uuid NOT NULL REFERENCES canonical_tracks,
  member_id   text NOT NULL,
  share_bp    integer NOT NULL CHECK (share_bp BETWEEN 1 AND 10000),
  evidence    text NOT NULL,
  state       text NOT NULL DEFAULT 'pending'
              CHECK (state IN ('pending','approved','disputed','rejected')),
  UNIQUE (track_id, member_id)
);

-- Phase 2: a pledge is a promise, not money held.
CREATE TABLE setlist_shares (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setlist_id     uuid NOT NULL REFERENCES setlists,
  payer_member   text NOT NULL,
  pledged_cents  integer NOT NULL CHECK (pledged_cents > 0),
  currency       char(3) NOT NULL,
  claim_until    date NOT NULL,
  payment_intent text UNIQUE,
  state          text NOT NULL DEFAULT 'pledged'
                 CHECK (state IN ('pledged','payable','paid','lapsed','refunded'))
);
CREATE TABLE direct_payout_splits (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  share_id         uuid NOT NULL REFERENCES setlist_shares,
  setlist_track_id uuid NOT NULL REFERENCES setlist_tracks,
  claim_id         uuid REFERENCES track_claims,
  amount_cents     integer NOT NULL CHECK (amount_cents >= 0),
  stripe_transfer  text UNIQUE,
  state            text NOT NULL DEFAULT 'awaiting_claim'
                   CHECK (state IN ('awaiting_claim','ready','transferred','lapsed','reversed')),
  UNIQUE NULLS NOT DISTINCT (share_id, setlist_track_id, claim_id),
  CHECK (state NOT IN ('ready','transferred') OR claim_id IS NOT NULL)
);

-- Sigmund's reminders. The unique rule makes a double send impossible.
CREATE TABLE setlist_reminders (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id   text NOT NULL,
  booking_ref text NOT NULL,                 -- gig calendar key
  show_date   date NOT NULL,
  step        text NOT NULL CHECK (step IN ('next_day','day_3','deadline_14','deadline_3')),
  due_at      timestamptz NOT NULL,
  state       text NOT NULL DEFAULT 'waiting'
              CHECK (state IN ('waiting','sent','done','not_played','skipped')),
  UNIQUE (member_id, booking_ref, show_date, step)
);
CREATE INDEX ON setlist_reminders (due_at) WHERE state = 'waiting';
