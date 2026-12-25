-- Single small-pilot state with optimistic concurrency. No browser table access.
create table public.pilot (
 id int primary key check (id = 1),
 version int not null default 0,
 data jsonb
);
alter table public.pilot enable row level security;
revoke all on public.pilot from anon, authenticated;
grant select,update on public.pilot to service_role;
insert into public.pilot(id) values(1);
