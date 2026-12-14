# Instalación en el proyecto compartido de KB WODS

José, este procedimiento requiere revisión y autorización antes de escribir en Supabase. PR-01 solo se ha probado localmente. Usa el proyecto existente y conserva íntegra su configuración. No ejecutes el historial de migraciones de este repositorio contra el proyecto compartido.

## 1. Inspección previa de solo lectura

1. Confirma la referencia del proyecto KB WODS y la rama pr-01-foundation. Abre [inspect.sql](../supabase/inspect.sql) y revisa sus consultas. Ejecuta el bloque completo en SQL Editor como administrador. Si la interfaz solo presenta el último resultado, ejecuta cada SELECT entre BEGIN TRANSACTION READ ONLY y COMMIT con un cliente que muestre todos los resultados. Guarda los resultados en privado para compararlos después.
2. Comprueba que existen auth.users y auth.uid(), public está expuesto en Data API y authenticated tiene USAGE en public. Revisa objetos, índices, funciones, tipos, disparadores de DDL y Auth, vistas, publicaciones, permisos de columna, permisos efectivos y predeterminados. Detente ante cualquier nombre vac_ previo. Investiga trips, trip_members, records y links sin prefijo. Si aparecen los cuatro se detendrá la migración. No renombres ni elimines nada. Un despliegue provisional requiere conciliación aparte.
3. En kb_training_sessions y kb_weekly_plan espera RLS activo, lectura y escritura de authenticated limitadas al propietario por auth.uid() = user_id. Comprueba USING para lectura, modificación y borrado, y WITH CHECK para alta y modificación. Revisa todas las políticas permisivas, que se combinan con OR. anon no debe tener acceso. Descarta BYPASSRLS, propiedad de tablas por roles web, TRUNCATE, derechos heredados excesivos, vistas o RPC SECURITY DEFINER que expongan datos ajenos. Revisa también otras tablas privadas y esquemas expuestos del proyecto. Si difieren del diseño o hay dudas, pausa la instalación y remite el hallazgo al responsable de KB. Esta migración no corrige permisos ajenos.
4. Verifica que el acceso actual por correo y contraseña funciona con cuentas ya autorizadas. No cambies registro, confirmación, correo, Site URL, redirecciones, proveedores, claves ni políticas de sesión. Si el método está desactivado, detente y consulta la alternativa de adaptar el cliente al proveedor existente. Cambiar Auth afectaría a ambas aplicaciones.

## 2. Copias y autorización

- Guarda los OID y definiciones, concesiones, políticas y configuración inspeccionada. Verifica una copia reciente recuperable del proyecto y su fecha. Si no está disponible, pide al administrador una copia lógica de los esquemas y datos de aplicación con pg_dump en formato personalizado desde un equipo autorizado, con TLS verificado. Resguarda las claves por separado. Una exportación de public no incluye Auth, Storage ni la configuración del servicio.
- Cifra la copia, valida el inventario con pg_restore --list y comprueba la restauración en un entorno aislado compatible. Sin respaldo recuperable y aprobación explícita, detente. Nunca restaures el proyecto compartido entero para retirar Vacaciones.
- Registra el funcionamiento inicial de KB con dos cuentas de prueba autorizadas, incluyendo inicio de sesión, sincronización, historial y plan semanal. Usa únicamente datos ficticios. Acuerda una ventana sin cambios de esquema concurrentes.

## 3. Migración tras aprobación

Ejecuta únicamente [202612140001_foundation.sql](../supabase/migrations/202612140001_foundation.sql) completo en SQL Editor. La transacción crea tablas nuevas. El límite de espera de bloqueo es de tres segundos porque la FK a auth.users puede requerir un bloqueo breve. Ante error cancela la transacción con ROLLBACK si quedó abierta, revisa el motivo y vuelve a inspeccionar. No fuerces el cambio.

Repite inspect.sql. Compara los objetos anteriores y guarda los OID de las cuatro tablas nuevas. Verifica RLS en cada una, cero permisos de anon y solo lectura de authenticated en vac_trips y vac_trip_members. En vac_records y vac_links se permiten SELECT, INSERT, UPDATE y DELETE bajo RLS. Revisa cualquier concesión adicional a otros roles y publicaciones automáticas antes de cargar datos.

## 4. Cliente y demostración

Con Node 24 ejecuta npm ci y cp -n .env.example .env.local en la raíz. Rellena VITE_SUPABASE_URL con la URL HTTPS del proyecto compartido y VITE_SUPABASE_PUBLISHABLE_KEY con la clave sb_publishable_ de API Keys. Nunca introduzcas service_role, claves secretas o URI de PostgreSQL en el navegador. Ejecuta npm run dev.

Sigue [IMPORT_GUIDE](IMPORT_GUIDE.md) para crear e importar primero demo.json. Usa un slug nuevo y comprueba que no existe previamente. Anota el UUID devuelto. Obtén en Authentication → Users los UUID de dos cuentas de prueba existentes y reserva una tercera cuenta de KB sin membresía. En SQL Editor, sustituye los marcadores y concede solo las dos membresías de la demo con aprobación del administrador.

```sql
insert into public.vac_trip_members(trip_id,user_id) values
('<uuid-demo>','<usuario-A>'),('<uuid-demo>','<usuario-B>');
```

## 5. Comprobaciones antes de los datos privados

- En perfiles de navegador independientes, A y B deben ver la demo y el mismo diagnóstico. C no debe ver viajes. Para probar aislamiento, importa otra demo cambiando slug y nombre y concede acceso solo a B. A debe seguir viendo únicamente la primera.
- Comprueba la Data API con las sesiones de prueba en un cliente local autorizado. Sin sesión espera rechazo. Con C, SELECT a las cuatro tablas debe devolver listas vacías. Los intentos de insertar miembros o registros en viajes ajenos deben fallar. A y B deben poder editar un registro ficticio compartido. Verifica que A no puede modificar filas de la segunda demo. SQL Editor como administrador omite RLS. Evita guardar o compartir JWT.
- Repite las pruebas de KB de la línea base. Verifica que una cuenta de Vacaciones no puede leer ni alterar sesiones o planes de otra cuenta mediante la API. Comprueba restauración de sesión y cierre de sesión en ambas aplicaciones. Si algo falla, detén la incorporación y evalúa la reversión.
- Solo tras superar estas pruebas y recibir autorización para los datos privados, sigue el apartado de carga completa de IMPORT_GUIDE. Asigna el nuevo UUID exclusivamente a los miembros reales y comprueba el diagnóstico. No reutilices cuentas de prueba para el viaje familiar.

## 6. Reversión limitada

Desactiva únicamente el cliente y el importador de Vacaciones. Exporta y verifica los datos nuevos si deben conservarse. Compara OID, definiciones, políticas, dependencias y disparadores con la captura de instalación. Si cambiaron o hay objetos nuevos ajenos, detente. No borres usuarios, no rotes claves compartidas ni modifiques KB.

Usa una copia privada de [revert.sql](../supabase/revert.sql). Sustituye los cuatro ceros por los OID originales en orden vac_links, vac_records, vac_trip_members, vac_trips. La plantilla bloquea brevemente esas tablas y termina en ROLLBACK para ensayar. Solo si la eliminación de los datos de Vacaciones está aprobada, cambia la última sentencia a COMMIT y ejecuta el bloque completo. DROP TABLE conjunto con RESTRICT elimina las dependencias propias y rechaza dependencias externas. Nunca añadas CASCADE. Repite la inspección y las pruebas de KB.
