-- Pocket Garden: one saved garden per signed-in user.
-- Run once in the Supabase SQL editor (or `supabase db push`).

create table if not exists public.gardens (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  -- The whole GameState as the app saves it (see src/game/types.ts).
  state      jsonb  not null,
  -- GameState.saved: ms timestamp of the client's last change. The newer copy wins.
  saved      bigint not null,
  updated_at timestamptz not null default now(),
  -- A garden is a few KB; refuse anything absurd.
  constraint gardens_state_size check (pg_column_size(state) < 262144)
);

-- Row-level security: each user can only see and change their own row.
alter table public.gardens enable row level security;

drop policy if exists "Read own garden"   on public.gardens;
drop policy if exists "Create own garden" on public.gardens;
drop policy if exists "Update own garden" on public.gardens;
drop policy if exists "Delete own garden" on public.gardens;

create policy "Read own garden" on public.gardens
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own garden" on public.gardens
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own garden" on public.gardens
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own garden" on public.gardens
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Guests (the anon role) get nothing.
revoke all on public.gardens from anon;
grant select, insert, update, delete on public.gardens to authenticated;

-- Save the caller's garden only if it is newer than the stored copy.
-- Returns true when written, false when the stored copy is newer (the app then downloads it).
-- SECURITY INVOKER: runs as the caller, so the policies above still apply.
create or replace function public.push_garden(p_state jsonb, p_saved bigint)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.gardens as g (user_id, state, saved)
  values ((select auth.uid()), p_state, p_saved)
  on conflict (user_id) do update
    set state = excluded.state, saved = excluded.saved, updated_at = now()
    where g.saved < excluded.saved;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke execute on function public.push_garden(jsonb, bigint) from public, anon;
grant execute on function public.push_garden(jsonb, bigint) to authenticated;
