-- Plantilla manual fuera de migrations. Solo tras aprobación y copia verificada.
-- Sustituir los cuatro ceros por los OID guardados al instalar, en este orden.
-- Sin cambios en esta plantilla se cancela la operación.
begin;
set local search_path = pg_catalog;
set local lock_timeout = '3s';
lock table public.vac_links, public.vac_records, public.vac_trip_members, public.vac_trips in access exclusive mode;
do $vac_guard$
begin
 if array['public.vac_links'::regclass::oid,'public.vac_records'::regclass::oid,
          'public.vac_trip_members'::regclass::oid,'public.vac_trips'::regclass::oid]
    <> array[0,0,0,0]::oid[]
 then raise exception 'Revisar OID originales de Vacaciones'; end if;
end
$vac_guard$;
-- La política de viajes depende de miembros. Retirar los cuatro objetos juntos.
drop table public.vac_links, public.vac_records, public.vac_trip_members, public.vac_trips restrict;
-- Ensayo por defecto. Cambiar solo esta última sentencia para una reversión aprobada.
rollback;
