# Validación de PR-01

Ejecutado con Node 24 y npm en Linux. Pasaron npm ci, npm run typecheck, npm run build y cuatro pruebas de node:test. La ejecución con TRIP_FILE, FOOD_FILE y TRAVEL_FILE añadió la comprobación privada indicada en IMPORT_GUIDE. Sin esas variables solo se usan datos ficticios.

- Food v1, Travel v1 y el itinerario v2 pasan el dry-run. 66 restaurantes, 14 días consecutivos, 83 elementos. Importación doble en PGlite con 1.111 registros y 2.693 enlaces por viaje privado al finalizar ambas cargas. Validación de claves, duplicados, referencias ausentes y compatibilidad sintética.
- PostgreSQL local ejecutó la migración con esquema Auth simulado. Dos miembros compartieron acceso y un tercero quedó aislado en otro viaje. Se rechazaron altas de miembros, escrituras ajenas, acceso anónimo y enlaces cruzados.
- Chromium a 375 px mostró el formulario sin desbordamiento y desactivó el acceso sin configuración. El servidor de desarrollo devolvió 403 al solicitar el JSON privado por la ruta de archivos. Búsqueda en dist sin coincidencias de identificadores privados de muestra, URI de base de datos, JWT o claves privilegiadas. El SDK incluye el prefijo literal de claves.
- Pendiente en Supabase real: sesiones, JWT, API y permisos del proyecto. No se aplicaron migraciones remotas.

## Conciliación con el diccionario
Se comprobaron los 66 restaurantes, 36 actividades, 58 trayectos, 12 medios, 4 vuelos, 4 hoteles, 68 lugares y 10 eventos. Los 175 pares únicos coinciden con las listas por actividad. Se mantienen aparte 159 proximidades, 42 puntos legados, 22 contextos, 88 equivalencias y 30 pendientes de verificación. El hash SHA-256 de Food coincide con el manifiesto. Se comprobaron los desfases IANA, duraciones y la escala de 445 minutos. Los estados de reserva, los destinos pendientes y las comidas por elegir siguen siendo datos privados.

Se probaron errores de hash, referencia ausente, viaje distinto, precio negativo, zona errónea, conexión inexistente y pares sobrantes. Se rechazó mezclar la versión parcial con la carga completa. Estas comprobaciones verifican coherencia interna. No confirman reservas, disponibilidad ni horarios con proveedores.
