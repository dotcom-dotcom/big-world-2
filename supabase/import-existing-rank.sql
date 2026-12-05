-- Import snapshot of the existing live leaderboard.
-- Run this in Supabase SQL Editor AFTER schema.sql.
-- Snapshot contains the 2 records returned by the live API on 2026-12-04.
-- If the live leaderboard has additional records, export them before switching production.

insert into public.rank_players (uid, data, updated_at)
values
  (
    'ud68dd6af0e52f7ee14e7',
    '{"nick":".......","av":"🧙","rp":1056,"w":5,"l":1,"d":0,"tw":0,"lv":22,"t":1796479609019}'::jsonb,
    now()
  ),
  (
    'ud6f223a4943fecb5371a',
    '{"nick":"ANYONE (2)","av":"🐉","rp":988,"w":1,"l":2,"d":0,"tw":0,"lv":10,"t":1796479649966}'::jsonb,
    now()
  )
on conflict (uid) do update
set data = excluded.data,
    updated_at = now();
