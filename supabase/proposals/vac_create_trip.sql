-- PROPUESTA OPCIONAL. Requiere revisión y autorización. No forma parte de migrations.
-- Ejecutar solo con un propietario de confianza y sin privilegios CREATE para roles web.
begin;
set local lock_timeout='3s';
create function public.vac_create_trip(request_id uuid, trip_name text, origin_zone text,
                                      destination_zone text, currency text)
returns uuid language plpgsql security definer set search_path = pg_catalog
as $vac$
declare
  actor uuid := auth.uid();
  created uuid;
begin
  if actor is null or not exists(select from public.vac_trip_members where user_id=actor)
  then raise exception 'Se requiere una membresía previa' using errcode='42501'; end if;
  if request_id is null or coalesce(length(btrim(trip_name)),0) not between 1 and 100
     or not exists(select from pg_timezone_names where name=origin_zone)
     or not exists(select from pg_timezone_names where name=destination_zone)
     or currency is null or currency !~ '^[A-Z]{3}$'
  then raise exception 'Datos de viaje inválidos'; end if;

  insert into public.vac_trips(slug,name)
    values('vac-'||actor::text||'-'||request_id::text,btrim(trip_name))
    on conflict(slug) do nothing returning id into created;
  if created is null then
    select t.id into strict created from public.vac_trips t
      join public.vac_trip_members m on m.trip_id=t.id
      where t.slug='vac-'||actor::text||'-'||request_id::text and m.user_id=actor;
    return created;
  end if;
  insert into public.vac_trip_members(trip_id,user_id) values(created,actor);
  insert into public.vac_records(trip_id,kind,source_id,data)
    values(created,'info','travel-v1',jsonb_build_object('trip',jsonb_build_object(
      'name',btrim(trip_name),'origin_timezone',origin_zone,
      'default_timezone',destination_zone,'default_currency',currency,'home_currency','EUR')));
  return created;
end
$vac$;
revoke all on function public.vac_create_trip(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.vac_create_trip(uuid,text,text,text,text) to authenticated;
commit;
