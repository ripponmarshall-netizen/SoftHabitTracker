-- Soft Habits on Neon. Run once, in order, on a project that has Neon Auth and the
-- Data API turned on. Each account has one row in `gardens`: everything the app
-- keeps on the phone. People can only ever read their own rows, and only save_garden()
-- can write, so a phone that is behind can't write over newer habits.

create table public.gardens (
  user_id uuid primary key references neon_auth."user" (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 1000000),
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- How each account stood at the start of a day, for the last 30 days it was used.
create table public.garden_copies (
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  day date not null,
  state jsonb not null,
  rev bigint not null,
  primary key (user_id, day)
);

alter table public.gardens enable row level security;
alter table public.garden_copies enable row level security;
create policy "read your own" on public.gardens for select to authenticated using (user_id = (select auth.uid()));
create policy "read your own" on public.garden_copies for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.gardens, public.garden_copies from public, anonymous, authenticated;
grant usage on schema public to authenticated;
grant select on public.gardens, public.garden_copies to authenticated;

create function public.keep_copy() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.garden_copies (user_id, day, state, rev)
  values (old.user_id, (now() at time zone 'America/Jamaica')::date, old.state, old.rev)
  on conflict (user_id, day) do nothing;
  if found then
    delete from public.garden_copies c
    where c.user_id = old.user_id
      and c.day not in (select k.day from public.garden_copies k where k.user_id = old.user_id order by k.day desc limit 30);
  end if;
  return null;
end $$;
create trigger keep_copy after update on public.gardens for each row execute function public.keep_copy();

-- Saves only if nobody saved since revision p_base (0 for the first save). Otherwise it
-- changes nothing and answers with what is there, for the phone to combine and try again.
create function public.save_garden(p_state jsonb, p_base bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  saved bigint;
  kept public.gardens;
begin
  if me is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'Nothing to save' using errcode = '22023'; end if;
  if coalesce(p_base, 0) = 0 then
    insert into public.gardens (user_id, state) values (me, p_state) on conflict (user_id) do nothing returning rev into saved;
  else
    update public.gardens set state = p_state, rev = rev + 1, updated_at = now() where user_id = me and rev = p_base returning rev into saved;
  end if;
  if saved is not null then return jsonb_build_object('ok', true, 'rev', saved); end if;
  select * into kept from public.gardens where user_id = me;
  return jsonb_build_object('ok', false, 'rev', coalesce(kept.rev, 0), 'state', kept.state);
end $$;
revoke all on function public.save_garden(jsonb, bigint), public.keep_copy() from public, anonymous, authenticated;
grant execute on function public.save_garden(jsonb, bigint) to authenticated;
