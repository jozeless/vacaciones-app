# Importación privada

## Primero una demo

Completa antes los pasos de inspección, respaldo y autorización de [SUPABASE_SETUP](SUPABASE_SETUP.md). El importador accede exclusivamente a public.vac_trips, public.vac_records y public.vac_links. El administrador gestiona public.vac_trip_members por separado. Usa una conexión restringida a las tres tablas de carga y autorizada para la importación. La URI se introduce en Bash sin guardarla en archivos. Comprueba el destino y el slug, pues la carga actualiza coincidencias.

Ejecuta mkdir -p private desde la raíz, guarda el ejemplo del final en private/demo.json y usa TLS verificado. Para una segunda demo cambia slug y nombre.

```bash
npm run import -- --dry-run private/demo.json
read -rsp 'URI PostgreSQL autorizada con TLS verificado ' DATABASE_URL
echo
DATABASE_URL="$DATABASE_URL" npm run import -- --apply private/demo.json
unset DATABASE_URL
```

## Carga completa tras validar ambas aplicaciones

La validación local y el dry-run se pueden ejecutar sin conexión. Reserva --apply para después de la prueba de convivencia y aprobación de la carga privada.

Desde la raíz crea private/ y coloca allí trip-v2.json entregado por separado, el JSON gastronómico original del ZIP y el JSON consolidado Travel Libraries. No copies el ZIP al repositorio. Usa un slug nuevo por viaje y conserva el mismo al repetirlo. Revisa el slug antes de escribir para evitar actualizar otro viaje. No se asignan miembros automáticamente.

```sh
mkdir -p private
npm run import -- --dry-run private/trip-v2.json private/Thailand_2026_Food_Library.json private/Thailand_2026_Travel_Libraries.json
TRIP_FILE=private/trip-v2.json FOOD_FILE=private/Thailand_2026_Food_Library.json TRAVEL_FILE=private/Thailand_2026_Travel_Libraries.json npm test
```

El primer comando npm verifica el lote sin abrir conexión. El segundo carga dos veces en memoria. Tras superar las comprobaciones de SUPABASE_SETUP, usa Bash e introduce la URI PostgreSQL autorizada con verificación TLS (sslmode=verify-full y CA de Supabase configurada). No uses una variable VITE_ para la URI.

```bash
read -rsp 'URI PostgreSQL autorizada ' DATABASE_URL
echo
DATABASE_URL="$DATABASE_URL" npm run import -- --apply private/trip-v2.json private/Thailand_2026_Food_Library.json private/Thailand_2026_Travel_Libraries.json
unset DATABASE_URL
```

Se muestran totales por tipo, número de enlaces y UUID al confirmar. Un error devuelve código distinto de cero. Las escrituras son atómicas y actualizan claves existentes. No se purgan registros ni enlaces omitidos. Si se reordena o elimina contenido, revisar enlaces anteriores en desarrollo antes de reutilizar la base.

## Otro viaje
Ejemplo mínimo de trip.json sin segundo archivo Food

```json
{
 "slug":"demo","name":"Demo",
 "records":[{"kind":"activity","id":"a","data":{"name":"Paseo"}},{"kind":"restaurant","id":"r","data":{"name":"Café"}}],
 "links":[{"from":["activity","a"],"relation":"compatible","to":["restaurant","r"]}],
 "days":[{"date":"2030-01-01","timezone":"Europe/Madrid","city":"Demo","hotel":null,"notes":[],"status":"planned",
 "blocks":{"morning":[{"label":"Paseo","type":"activity","ref":["activity","a"],"start":null,"end":null,"status":"planned"}],"afternoon":[],"night":[]}}]
}
```

Usa identificadores de texto y referencias [tipo,id] presentes en el lote. Horas HH:mm locales o null. Un elemento puede indicar su propia timezone. Estados planned, optional, pending y confirmed. Una comida meal pendiente admite ref null. Las asignadas enlazan restaurante o alojamiento para desayunos incluidos. Los espacios libres son listas vacías. Food v1 opcional añade restaurants, recommended_by_itinerary, christmas_options y sources. Se conservan las opciones originales aunque el itinerario tenga una corrección posterior.

Travel Libraries v1 se pasa después de Food. Se verifica el SHA-256 de los bytes originales de Food antes de cargar. No reformatear ese archivo. El diccionario Markdown solo sirve de referencia. El itinerario v2 usa los ID consolidados. No combines el trip.json provisional con Travel. Si ya aplicaste la carga provisional, detente y planifica la conciliación en una copia aislada. El importador bloquea esa mezcla para evitar duplicados, sin borrar datos. Para CSV se prevé una hoja por tipo y otra de enlaces, UTF-8, valores complejos serializados como JSON y conversión al mismo validador antes de escribir.
