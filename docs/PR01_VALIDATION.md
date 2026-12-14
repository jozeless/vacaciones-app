# Validación de PR-01

Ejecutado con Node 24 y npm en Linux. Pasaron npm ci, npm run typecheck, npm run build y tres pruebas de node:test. La ejecución con TRIP_FILE y FOOD_FILE añadió la comprobación privada indicada en IMPORT_GUIDE. Sin esas variables solo se usan datos ficticios.

- Food v1 y el itinerario convertido pasan el dry-run. 66 restaurantes, 14 días consecutivos, 83 elementos. Importación doble en PGlite con 682 registros y 725 enlaces por viaje privado al finalizar ambas cargas. Validación de claves, duplicados, referencias ausentes y compatibilidad sintética.
- PostgreSQL local ejecutó la migración con esquema Auth simulado. Dos miembros compartieron acceso y un tercero quedó aislado en otro viaje. Se rechazaron altas de miembros, escrituras ajenas, acceso anónimo y enlaces cruzados.
- Chromium a 375 px mostró el formulario sin desbordamiento y desactivó el acceso sin configuración. El servidor de desarrollo devolvió 403 al solicitar el JSON privado por la ruta de archivos. Búsqueda en dist sin coincidencias de identificadores privados de muestra, URI de base de datos, JWT o claves privilegiadas. El SDK incluye el prefijo literal de claves.
- Pendiente en Supabase real: sesiones, JWT, API y permisos del proyecto. No se aplicaron migraciones remotas.

## Cobertura pendiente

Faltan Thailand_2026_Travel_Libraries.json y Thailand_2026_Data_Dictionary.md. Los 17 registros de actividad derivados de referencias gastronómicas, 1 trayecto, 4 vuelos, 4 hoteles y 1 evento del itinerario son provisionales. No se pueden certificar los 36, 58, 12 medios, 4 vuelos, 4 hoteles, 68 lugares, 10 eventos y 175 relaciones del inventario completo. Los 159 enlaces de proximidad se conservan aparte. Las correcciones del itinerario prevalecen para horarios, desayunos incluidos, destino pendiente y reserva pendiente. Las opciones no seleccionadas permanecen en notas.
