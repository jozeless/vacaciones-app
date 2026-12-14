begin;
create table public.trips (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check (btrim(slug) <> ''),
 name text not null check (btrim(name) <> '')
);
create table public.trip_members (
 trip_id uuid references public.trips on delete cascade,
 user_id uuid references auth.users on delete cascade,
 primary key(trip_id,user_id)
);
create index members_by_user on public.trip_members(user_id,trip_id);

create table public.records (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.trips on delete cascade,
 kind text not null check(kind in ('destination','place','day','slot','restaurant','activity','route','mode','flight','hotel','event','budget','expense','info','anchor','offer','recommendation','source')),
 source_id text not null check (btrim(source_id) <> ''),
 data jsonb not null check(jsonb_typeof(data)='object'),
 unique(trip_id,kind,source_id),
 unique(trip_id,id)
);
create table public.links (
 trip_id uuid not null,
 origin uuid not null,
 relation text not null check(btrim(relation)<>''),
 target uuid not null,
 data jsonb not null default '{}' check(jsonb_typeof(data)='object'),
 primary key(trip_id,origin,relation,target),
 foreign key(trip_id,origin) references public.records(trip_id,id) on delete cascade,
 foreign key(trip_id,target) references public.records(trip_id,id) on delete cascade
);
create index incoming on public.links(trip_id,target);
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.records enable row level security;
alter table public.links enable row level security;
revoke all on public.trips, public.trip_members, public.records, public.links from public, anon, authenticated;
grant select on public.trips, public.trip_members to authenticated;
grant select,insert,update,delete on public.records, public.links to authenticated;
create policy own_membership on public.trip_members for select to authenticated using(user_id=(select auth.uid()));
create policy member_trips on public.trips for select to authenticated using(id in (select trip_id from public.trip_members));
create policy member_records on public.records for all to authenticated
 using(trip_id in (select trip_id from public.trip_members))
 with check(trip_id in (select trip_id from public.trip_members));
create policy member_links on public.links for all to authenticated
 using(trip_id in (select trip_id from public.trip_members))
 with check(trip_id in (select trip_id from public.trip_members));
commit;
