# Validación de PR-01

## Producción · Confirmación familiar

La familia confirmó que las dos cuentas familiares iniciaron sesión en el frontend y accedieron al viaje principal. Los datos mostrados coinciden con la importación y KB WODS sigue funcionando normalmente. También se confirmó que las siete tablas tienen RLS activo y que se conservan las tres tablas originales de KB WODS.

| Viaje | Registros | Enlaces | Miembros |
|---|---:|---:|---:|
| Demo | 4 | 3 | 2 |
| Viaje principal | 1.111 | 2.693 | 2 |

## Comprobaciones pendientes en producción

El acceso de las dos cuentas confirma el funcionamiento para miembros autorizados. Queda por comprobar qué puede hacer una cuenta sin autorización y si se pueden recuperar los datos ante una incidencia.

- [ ] Probar la API sin sesión y con el JWT de una tercera cuenta sin membresía. Verificar que no puede leer ni modificar datos ni concederse acceso.
- [ ] Con datos ficticios y membresías distintas, verificar el aislamiento entre viajes y el rechazo de lecturas y escrituras sobre entrenamientos y planes de otros usuarios.
- [ ] Revisar las políticas y permisos efectivos, roles heredados, vistas, funciones privilegiadas y publicaciones del proyecto compartido. Comprobar la renovación y el cierre de sesión en ambas aplicaciones.
- [ ] Verificar la fecha, cobertura y custodia de una copia de seguridad reciente. Ensayar su restauración en un entorno aislado y comprobar la integridad de los datos recuperados.

El [procedimiento de instalación y reversión](SUPABASE_SETUP.md) detalla estos controles. La reversión local de las tablas de Vacaciones no demuestra que se pueda restaurar una copia del proyecto compartido.

## Pruebas locales

Ejecutado con Node 24 y npm en Linux. Pasaron npm ci, npm run typecheck, npm run build y cuatro pruebas de node:test. La ejecución con TRIP_FILE, FOOD_FILE y TRAVEL_FILE añadió la comprobación privada indicada en IMPORT_GUIDE. Sin esas variables solo se usan datos ficticios.

- Food v1, Travel v1 y el itinerario v2 pasan el dry-run. 66 restaurantes, 14 días consecutivos, 83 elementos. Importación doble en PGlite con 1.111 registros y 2.693 enlaces por viaje privado al finalizar ambas cargas. Validación de claves, duplicados, referencias ausentes y compatibilidad sintética.
- PostgreSQL local ejecutó la migración con esquema Auth simulado. Dos miembros compartieron acceso y un tercero quedó aislado en otro viaje. Se rechazaron altas de miembros, escrituras ajenas, acceso anónimo y enlaces cruzados.
- Chromium a 375 px mostró el formulario sin desbordamiento y desactivó el acceso sin configuración. El servidor de desarrollo devolvió 403 al solicitar el JSON privado por la ruta de archivos. Búsqueda en dist sin coincidencias de identificadores privados de muestra, URI de base de datos, JWT o claves privilegiadas. El SDK incluye el prefijo literal de claves.

## Conciliación con el diccionario
Se comprobaron los 66 restaurantes, 36 actividades, 58 trayectos, 12 medios, 4 vuelos, 4 hoteles, 68 lugares y 10 eventos. Los 175 pares únicos coinciden con las listas por actividad. Se mantienen aparte 159 proximidades, 42 puntos legados, 22 contextos, 88 equivalencias y 30 pendientes de verificación. El hash SHA-256 de Food coincide con el manifiesto. Se comprobaron los desfases IANA, duraciones y la escala de 445 minutos. Los estados de reserva, los destinos pendientes y las comidas por elegir siguen siendo datos privados.

Se probaron errores de hash, referencia ausente, viaje distinto, precio negativo, zona errónea, conexión inexistente y pares sobrantes. Se rechazó mezclar la versión parcial con la carga completa. Estas comprobaciones verifican coherencia interna. No confirman reservas, disponibilidad ni horarios con proveedores.

## Convivencia local con KB WODS
La prueba de migración crea primero tablas ficticias de sesiones y planes, un índice primario, políticas por dueño, una función, un disparador, datos de prueba y una tabla genérica records. Compara filas, OID, permisos, RLS, políticas, función y disparador antes y después de migrar, importar y revertir. Se simulan concesiones predeterminadas amplias. Un TRUNCATE heredado provoca una excepción y revierte el DDL. Repetir la migración se rechaza. La plantilla de reversión rechaza OID incorrectos, permite ensayar y retira solo las tablas nuevas en la base desechable.

Pasaron la denegación de anon en las cuatro tablas, la exclusión de una cuenta KB sin membresía, el bloqueo de autoasignaciones, la edición compartida, el aislamiento de viajes y la protección de datos KB ajenos. Se repitió la importación completa con 1.111 filas de contenido y 2.693 enlaces. Las pruebas ordinarias usan únicamente fixtures ficticias.

Como comprobación adicional en otra instancia PGlite se cargó la migración de KB del commit 1236d46a749720e101de2ceef984d13c049f4f6b y se ejecutó supabase/tests/rls.sql de KB antes y después del SQL de Vacaciones. Ambas ejecuciones pasaron. Se omitió la directiva de psql de parada ante errores porque el ejecutor local ya interrumpe al fallar una consulta.

Chromium a 375 px con respuestas interceptadas localmente de Auth y REST verificó inicio por contraseña, selector desde vac_trips, recuento desde vac_records filtrado por trip_id, sesión vac_ y cierre con scope=local. Se conservó un valor ficticio en la clave de almacenamiento de KB.
