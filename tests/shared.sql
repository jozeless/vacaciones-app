-- Simulación reducida con datos ficticios. Solo PGlite.
create table public.records (id integer primary key);
insert into public.records values (17);
create table public.kb_training_sessions (user_id uuid references auth.users, id uuid primary key default gen_random_uuid());
create table public.kb_weekly_plan (user_id uuid primary key references auth.users, weekday text default 'Monday');
create function public.kb_fixture_guard() returns trigger language plpgsql as $$
begin raise exception 'Escritura inesperada en KB'; end;
$$;
create trigger kb_fixture_update before update on public.kb_training_sessions
for each row execute function public.kb_fixture_guard();
alter table public.kb_training_sessions enable row level security;
alter table public.kb_weekly_plan enable row level security;
create policy kb_sessions_owner on public.kb_training_sessions for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy kb_plan_owner on public.kb_weekly_plan for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select,insert,update,delete on public.kb_training_sessions, public.kb_weekly_plan to authenticated;
-- Simular privilegios automáticos amplios en tablas futuras.
alter default privileges in schema public grant all on tables to anon,authenticated;
