# PR-02 · Travel Experience

## Validación familiar completada

La familia confirmó que las **19 de 19 comprobaciones funcionales de PR-02** fueron satisfactorias. La fusión se realizó manualmente en GitHub.

La activación de «Nuevo viaje» y la revisión de su propuesta SQL se aplazan hasta después del viaje. Los viajes existentes no requieren cambios adicionales en Supabase.

## Guía de uso
Inicia sesión con una cuenta existente. El desplegable conserva el último viaje de esa cuenta en el dispositivo y comprueba su presencia en la lista autorizada antes de abrirlo. Para cambiar, usa el mismo selector de la cabecera. La flecha circular recarga la página.

- **Hoy** usa la zona del viaje y tiene en cuenta el primer día en origen y el regreso confirmado. Muestra los siguientes elementos con hora. Las fechas sin plan conservan el acceso al itinerario.
- **Itinerario** abre un día a la vez. Pulsa una ficha para consultarla o el lápiz para cambiar hora, notas, orden y bloque. Los candados protegen vuelos, traslados y confirmaciones en la interfaz. Esta protección contra ediciones accidentales no cambia los permisos RLS. El botón + enlaza una ficha existente.
- **Bibliotecas** permite buscar, filtrar, crear fichas y añadirlas a un día. La proximidad usa minutos a pie estimados desde el hotel o la actividad elegida. Cuando falten tiempos, las opciones sin estimación aparecen al final. Las recomendaciones dependen de la compatibilidad almacenada. Comprueba horarios excepcionales y disponibilidad antes de reservar.
- **Budget** lleva los saldos por ciudad en EUR. Los gastos en moneda local guardan su cambio y su equivalente en EUR. Se puede introducir un cambio manual cuando no hay cotización. Una edición conserva el cambio inicial mientras no cambie la moneda.

Para validar, usar Demo para altas, ediciones y eliminaciones. Las escrituras de la vista previa conectada afectan al viaje seleccionado. Con dos dispositivos, comprobar que el segundo ve los cambios al volver a la ventana o en el siguiente minuto. Comprobar el viaje familiar en modo consulta. No hace falta repetir ninguna carga.

## Servicios y privacidad
La cabecera abre el conversor y la opción de GPS. Frankfurter v2 recibe la moneda y devuelve el último cambio de referencia disponible con su fecha. Open-Meteo recibe coordenadas redondeadas a dos decimales de la ciudad programada o, al pulsar el botón de ubicación y conceder permiso, del dispositivo. No se guarda el GPS en Supabase. Los horarios de actualización del clima indican la consulta en hora del dispositivo. Las tarjetas usan previsiones de hasta 16 días para la última ciudad de la ruta, si hay coordenadas y cobertura. Una raya indica que falta previsión. No se usa un tipo de cambio ficticio.

## Datos compartidos
El cliente usa únicamente vac_trips, vac_records y vac_links bajo RLS para los viajes existentes. Solicita los tipos y relaciones que muestra en páginas ordenadas hasta recibir una página vacía. Las fichas y los elementos se relacionan por UUID mediante includes y uses. Mover un elemento dentro del día cambia su bloque y posición. Eliminarlo retira sus enlaces mediante la FK. El registro de biblioteca permanece.

Las altas reutilizan UUID al reintentar. Las ediciones y bajas comprueban la revisión leída. Una actualización concurrente obliga a revisar los datos. El cliente refresca al recuperar conexión, al recuperar foco y cada minuto en pantalla. El reintento vive en memoria. Si la red falla entre crear un elemento y crear sus dos enlaces, reintentar sin cerrar la pantalla. Abandonar entonces puede dejar un elemento sin enlaces. No hay cola persistente sin conexión.

## Nuevo viaje · aplazado
La propuesta [vac_create_trip.sql](../supabase/proposals/vac_create_trip.sql) queda fuera de las migraciones. No se ha aplicado. Hasta su aprobación el alta no está habilitada en el servidor. El resto de módulos funciona sin ella.

Tras revisión y aprobación, un administrador podría ejecutar solo la propuesta en SQL Editor. Verificar el propietario de confianza y la ausencia de permisos CREATE para los roles web en public. La función SECURITY DEFINER fija search_path, usa auth.uid(), exige membresía previa, valida zonas y crea el viaje, la membresía del solicitante y los metadatos en una transacción. No acepta un UUID de usuario. La misma solicitud de la misma cuenta devuelve el viaje existente. La incorporación de más miembros permanece en administración. No modifica Auth, políticas ni objetos de KB.

## Pruebas locales
Pasaron npm ci, npm run typecheck, npm run build y las cinco pruebas de npm test. Vite avisa sobre directivas use client del paquete de iconos en este bundle cliente. La RPC se probó en PGlite con cuentas ficticias, incluyendo rechazo anónimo, exclusión sin membresía y reintento sin duplicados.

La prueba opcional tests/mobile.py requiere Python con Playwright, Chromium y el build configurado. Para reproducir con datos ficticios desde la raíz se puede ejecutar

```sh
VITE_SUPABASE_URL=https://vac-test.invalid VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_fixture npm run build
CHROMIUM=/usr/bin/chromium python tests/mobile.py
```

La prueba intercepta las solicitudes de red y simula el servidor en memoria. A 375 px se verificaron acceso, selección, paginación, alta de comida, respuesta perdida tras escritura, edición sin red y reintento, cambio de bloque, reordenación, baja, ficha nueva, presupuesto y alta, edición y baja de gastos. Otra sesión leyó el gasto. Cambiar a un viaje vacío separó las bibliotecas.

También se leyó una instantánea privada del catálogo validado, con páginas de hasta 55 filas. Se recorrieron 14 días y 83 elementos y se comprobaron 66 restaurantes y 36 actividades. La misma prueba pasó con el HTML autónomo servido localmente. No se reimportó el viaje. No se escribieron datos en Supabase real.
