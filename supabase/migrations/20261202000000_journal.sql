create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

insert into public.profiles (id) select id from auth.users on conflict do nothing;

create function public.create_journal_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;
revoke all on function public.create_journal_profile() from public, anon, authenticated;
create trigger create_journal_profile after insert on auth.users
for each row execute function public.create_journal_profile();

create table public.strategies (
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (user_id, name)
);

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9^][A-Z0-9./:_^-]{0,23}$'),
  asset_class text not null check (asset_class in ('Stock','ETF','Option','Future','Forex','Crypto','Other')),
  side text not null check (side in ('Long','Short')),
  entry_price numeric(20,8) not null check (entry_price > 0 and entry_price <> 'NaN'),
  exit_price numeric(20,8) not null check (exit_price >= 0 and exit_price <> 'NaN'),
  quantity numeric(20,8) not null check (quantity > 0 and quantity <> 'NaN'),
  multiplier numeric(20,8) not null default 1 check (multiplier > 0 and multiplier <> 'NaN'),
  fees numeric(20,8) not null default 0 check (fees >= 0 and fees <> 'NaN'),
  stop_price numeric(20,8) check (stop_price >= 0 and stop_price <> 'NaN'),
  entry_date date not null,
  exit_date date not null check (exit_date >= entry_date),
  strategy_tags text[] not null default '{}' check (cardinality(strategy_tags) <= 8),
  notes text not null default '' check (char_length(notes) <= 4000),
  source_key text check (char_length(source_key) <= 120),
  created_at timestamptz not null default now(),
  unique (user_id, source_key),
  check (stop_price is null or (side = 'Long' and stop_price < entry_price) or (side = 'Short' and stop_price > entry_price))
);

create index trades_user_id_id on public.trades (user_id, id);
create index trades_user_exit_date on public.trades (user_id, exit_date desc, id);
create index trades_user_symbol on public.trades (user_id, symbol);
create index trades_strategy_tags on public.trades using gin (strategy_tags);

create function public.register_journal_strategies() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.strategy_tags) as tag
    where tag is null or tag <> btrim(tag) or tag ~ '[[:cntrl:]]' or char_length(tag) not between 1 and 40
  ) or cardinality(new.strategy_tags) <> (select count(distinct tag) from unnest(new.strategy_tags) as tag)
  then
    raise exception 'Invalid strategy tags' using errcode = '23514';
  end if;

  insert into public.strategies (user_id, name)
  select new.user_id, tag from unnest(new.strategy_tags) as tag order by tag
  on conflict (user_id, name) do nothing;
  return new;
end;
$$;
revoke all on function public.register_journal_strategies() from public, anon, authenticated;
create trigger register_journal_strategies after insert or update of strategy_tags on public.trades
for each row execute function public.register_journal_strategies();

alter table public.profiles enable row level security;
alter table public.strategies enable row level security;
alter table public.trades enable row level security;

create policy own_profile on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy edit_own_profile on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy own_strategies on public.strategies for select to authenticated using ((select auth.uid()) = user_id);
create policy add_own_strategies on public.strategies for insert to authenticated with check ((select auth.uid()) = user_id);
create policy own_trades on public.trades for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Serialize decimals as text across PostgREST to preserve every digit.
create view public.journal_trades with (security_invoker = true) as
select id, user_id, symbol, asset_class, side, entry_price::text, exit_price::text,
  quantity::text, multiplier::text, fees::text, stop_price::text, entry_date, exit_date,
  strategy_tags, notes
from public.trades;

revoke all on public.profiles, public.strategies, public.trades, public.journal_trades from public, anon, authenticated;
grant select on public.profiles, public.strategies, public.trades, public.journal_trades to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert on public.strategies, public.trades to authenticated;
grant update (symbol, asset_class, side, entry_price, exit_price, quantity, multiplier,
  fees, stop_price, entry_date, exit_date, strategy_tags, notes), delete on public.trades to authenticated;
