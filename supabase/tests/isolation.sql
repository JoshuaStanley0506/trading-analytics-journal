begin;
insert into auth.users (id) values ('10000000-0000-4000-8000-000000000001'), ('10000000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

insert into public.trades (user_id, symbol, asset_class, side, entry_price, exit_price, quantity,
  entry_date, exit_date, strategy_tags, source_key)
values ('10000000-0000-4000-8000-000000000001', 'SPY', 'ETF', 'Long', 999999999999.12345678,
  999999999999.12345679, 2, '2026-01-01', '2026-01-02', '{Breakout}', 'csv:test')
on conflict (user_id, source_key) do nothing;
update public.profiles set display_name = 'First user';

do $$
begin
  if (select count(*) from public.profiles) <> 1 or (select display_name from public.profiles) <> 'First user' then
    raise exception 'Profile provisioning or update failed';
  end if;
  if (select entry_price from public.journal_trades) <> '999999999999.12345678' then
    raise exception 'Decimal precision lost';
  end if;
  if (select count(*) from public.strategies) <> 1 then raise exception 'Strategy registration failed'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
do $$
begin
  if (select count(*) from public.trades) <> 0 or (select count(*) from public.journal_trades) <> 0
    or (select count(*) from public.strategies) <> 0 or (select count(*) from public.profiles) <> 1 then
    raise exception 'Cross-user read exposed data';
  end if;
  update public.trades set notes = 'forged';
  if found then raise exception 'Cross-user update worked'; end if;
  delete from public.trades;
  if found then raise exception 'Cross-user delete worked'; end if;
  begin
    insert into public.trades (user_id, symbol, asset_class, side, entry_price, exit_price, quantity, entry_date, exit_date)
    values ('10000000-0000-4000-8000-000000000001', 'SPY', 'ETF', 'Long', 1, 2, 1, '2026-01-01', '2026-01-02');
    raise exception 'Cross-user insert worked';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.journal_trades;
    raise exception 'Anonymous journal access worked';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
