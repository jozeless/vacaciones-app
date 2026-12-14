-- Ejecutar como administrador. Solo metadatos, sin consultar filas privadas.
begin transaction read only;
select current_database(), current_user, to_regclass('auth.users'), to_regprocedure('auth.uid()');

-- Bloqueos vac_ y posibles instalaciones anteriores sin prefijo.
select c.oid, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity,
       pg_get_userbyid(c.relowner) as owner, c.relacl
from pg_class c where c.relnamespace='public'::regnamespace
order by c.relname;

select typname from pg_type where typnamespace='public'::regnamespace and left(typname,4)='vac_';
select table_name,column_name,data_type from information_schema.columns
where table_schema='public' and (table_name in ('trips','trip_members','records','links')
or left(table_name,4)='vac_' or left(table_name,3)='kb_') order by table_name,ordinal_position;
select * from pg_policies where schemaname='public' order by tablename,policyname;
select * from pg_indexes where schemaname='public' order by tablename,indexname;
select t.tgrelid::regclass, t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t join pg_class c on c.oid=t.tgrelid
where not t.tgisinternal and c.relnamespace in ('public'::regnamespace,'auth'::regnamespace);
select evtname,evtevent,evtenabled,evtfoid::regprocedure from pg_event_trigger;

-- Acceso efectivo, incluidos permisos heredados y operaciones que omiten RLS.
select rolname,rolsuper,rolbypassrls,has_schema_privilege(oid,'public','USAGE') as usage,
       has_schema_privilege(oid,'public','CREATE') as can_create
from pg_roles where rolname in ('anon','authenticated','service_role');
select r.rolname,c.relname,p.privilege
from pg_class c cross join pg_roles r
cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege)
where c.relnamespace='public'::regnamespace and c.relkind in ('r','p','v','m')
and r.rolname in ('anon','authenticated') and has_table_privilege(r.oid,c.oid,p.privilege)
order by 1,2,3;
select * from information_schema.column_privileges where table_schema='public'
and grantee in ('anon','authenticated','PUBLIC');
select defaclrole::regrole,defaclnamespace,defaclobjtype,defaclacl from pg_default_acl
where defaclnamespace in (0,'public'::regnamespace);
select p.oid::regprocedure,p.prosecdef,p.proacl,
       has_function_privilege('anon',p.oid,'execute') as anon_exec,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_exec
from pg_proc p where p.pronamespace='public'::regnamespace;
select pubname,puballtables from pg_publication;
select pubname,tablename from pg_publication_tables where schemaname='public';
commit;
