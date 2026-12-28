begin;
select plan(3);
insert into neon_auth."user" (id, email) values ('00000000-0000-0000-0000-0000000000f7', 'f7@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f7","role":"authenticated"}';
insert into public.transactions (id, kind, amount_cents, occurred_on)
values ('00000000-0000-0000-0000-00000000f701', 'income', 1000, '2030-01-10');
create function pg_temp.closing(p_today date) returns int language sql as $$
  select count(*)::int from jsonb_array_elements(private.my_alerts(p_today)) a where a ->> 'kind' = 'closing'
$$;
reset role;
set local "myfinance.uid" = '00000000-0000-0000-0000-0000000000f7';
select is(pg_temp.closing('2030-02-01'), 1, 'the summary is announced when the month turns');
select is(pg_temp.closing('2030-02-06'), 0, 'not after the first days');
select is(pg_temp.closing('2030-03-01'), 0, 'nothing to say about an empty month');
select * from finish();
rollback;
