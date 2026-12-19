create table if not exists public.afm_events (
  id uuid not null, stage smallint not null check(stage between 0 and 2),
  path text not null, source text not null, via text not null,
  seen_at timestamptz not null default now(),
  primary key(id,stage)
);
create index if not exists afm_seen on public.afm_events(seen_at);
alter table public.afm_events enable row level security;
revoke all on public.afm_events from public, anon, authenticated;
grant select,insert,delete on public.afm_events to service_role;
