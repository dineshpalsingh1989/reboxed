-- Reboxed: shared desk for signed-in staff.
-- Run once in the Supabase SQL editor (Project → SQL Editor → New query → paste → Run).

-- One row per desk; the whole desk is a JSON document with a version number.
create table if not exists public.desks (
  id          text primary key,
  state       jsonb not null,
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

alter table public.desks enable row level security;

-- Signed-in staff can read. Nobody writes the table directly: writes go through save_desk().
drop policy if exists "staff can read desks" on public.desks;
create policy "staff can read desks" on public.desks for select to authenticated using (true);

-- Version-checked save: succeeds only if nobody saved since p_base. Returns the new version, or null on conflict.
create or replace function public.save_desk(p_id text, p_state jsonb, p_base integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into desks (id, state, version, updated_by)
  values (p_id, p_state, 1, auth.email())
  on conflict (id) do update
    set state = excluded.state, version = desks.version + 1, updated_at = now(), updated_by = auth.email()
    where desks.version = p_base
  returning version into v;
  return v;
end;
$$;

revoke all on function public.save_desk(text, jsonb, integer) from public, anon;
grant execute on function public.save_desk(text, jsonb, integer) to authenticated;

-- Live updates to every open screen.
do $$ begin
  alter publication supabase_realtime add table public.desks;
exception when duplicate_object then null; end $$;

-- Private bucket for item and packing photos (shown through short-lived signed links).
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "staff can upload photos" on storage.objects;
create policy "staff can upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'photos');
drop policy if exists "staff can view photos" on storage.objects;
create policy "staff can view photos" on storage.objects for select to authenticated using (bucket_id = 'photos');
