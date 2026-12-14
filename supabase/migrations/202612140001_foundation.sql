-- Instalación inicial de Vacaciones. Nunca reutilizar objetos existentes.
begin;
set local search_path = pg_catalog;
set local lock_timeout = '3s';

do $vac_guard$
begin
 if exists (select from pg_class where relnamespace='public'::regnamespace and left(relname,4)='vac_')
 or exists (select from pg_type where typnamespace='public'::regnamespace and left(typname,4)='vac_')
 or exists (select from pg_proc where pronamespace='public'::regnamespace and left(proname,4)='vac_')
 or exists (select from pg_policies where schemaname='public' and left(policyname,4)='vac_')
 then raise exception 'Conflicto vac_ en public. Revisar supabase/inspect.sql'; end if;

 -- Firma de la versión provisional. No tocar tablas homónimas de otras aplicaciones.
 if to_regclass('public.trips') is not null and to_regclass('public.trip_members') is not null
 and to_regclass('public.records') is not null and to_regclass('public.links') is not null
 then raise exception 'Posible instalación anterior sin prefijo. Revisar antes de continuar'; end if;
 if exists (select from pg_roles where rolname in ('authenticated','anon') and (rolsuper or rolbypassrls))
 or not has_schema_privilege('authenticated','public','usage')
 then raise exception 'Revisar los permisos de los roles de API'; end if;
end
$vac_guard$;

create table public.vac_trips (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check (btrim(slug) <> ''),
 name text not null check (btrim(name) <> '')
);
create table public.vac_trip_members (
 trip_id uuid references public.vac_trips on delete cascade,
 user_id uuid references auth.users on delete cascade,
 primary key(trip_id,user_id)
);
create index vac_members_by_user on public.vac_trip_members(user_id,trip_id);

create table public.vac_records (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.vac_trips on delete cascade,
 kind text not null check(kind in ('destination','place','day','slot','restaurant','activity','route','mode','flight','hotel','event','budget','expense','info','anchor','offer','recommendation','source')),
 source_id text not null check (btrim(source_id) <> ''),
 data jsonb not null check(jsonb_typeof(data)='object'),
 unique(trip_id,kind,source_id),
 unique(trip_id,id)
);
create table public.vac_links (
 trip_id uuid not null,
 origin uuid not null,
 relation text not null check(btrim(relation)<>''),
 target uuid not null,
 data jsonb not null default '{}' check(jsonb_typeof(data)='object'),
 primary key(trip_id,origin,relation,target),
 foreign key(trip_id,origin) references public.vac_records(trip_id,id) on delete cascade,
 foreign key(trip_id,target) references public.vac_records(trip_id,id) on delete cascade
);
create index vac_incoming on public.vac_links(trip_id,target);
alter table public.vac_trips enable row level security;
alter table public.vac_trip_members enable row level security;
alter table public.vac_records enable row level security;
alter table public.vac_links enable row level security;
revoke all on public.vac_trips, public.vac_trip_members, public.vac_records, public.vac_links from public, anon, authenticated;
grant select on public.vac_trips, public.vac_trip_members to authenticated;
grant select,insert,update,delete on public.vac_records, public.vac_links to authenticated;
create policy vac_own_membership on public.vac_trip_members for select to authenticated using(user_id=(select auth.uid()));
create policy vac_member_trips on public.vac_trips for select to authenticated using(id in (select trip_id from public.vac_trip_members));
create policy vac_member_records on public.vac_records for all to authenticated
 using(trip_id in (select trip_id from public.vac_trip_members))
 with check(trip_id in (select trip_id from public.vac_trip_members));
create policy vac_member_links on public.vac_links for all to authenticated
 using(trip_id in (select trip_id from public.vac_trip_members))
 with check(trip_id in (select trip_id from public.vac_trip_members));
-- Las concesiones heredadas pueden sobrevivir al REVOKE directo.
do $vac_permissions$
declare
 obj regclass;
 permission text;
begin
 foreach obj in array array['public.vac_trips'::regclass,'public.vac_trip_members'::regclass,
                           'public.vac_records'::regclass,'public.vac_links'::regclass]
 loop
  foreach permission in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']
  loop
   if has_table_privilege('anon',obj,permission)
      or has_table_privilege('authenticated',obj,permission) <>
         (permission='SELECT' or (permission in ('INSERT','UPDATE','DELETE')
          and obj in ('public.vac_records'::regclass,'public.vac_links'::regclass)))
   then raise exception 'Permiso inesperado en % (%)', obj, permission; end if;
  end loop;
 end loop;
end
$vac_permissions$;
commit;
