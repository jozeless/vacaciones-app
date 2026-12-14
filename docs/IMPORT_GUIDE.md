# Importación privada

Desde la raíz crea private/ y coloca allí trip.json entregado por separado y el JSON gastronómico del ZIP. No copies el ZIP al repositorio. Usa un slug nuevo por viaje y conserva el mismo al repetirlo. Revisa el slug antes de escribir para evitar actualizar otro viaje. No se asignan miembros automáticamente.

```sh
mkdir -p private
npm run import -- --dry-run private/trip.json private/Thailand_2026_Food_Library.json
TRIP_FILE=private/trip.json FOOD_FILE=private/Thailand_2026_Food_Library.json npm test
```

El primer comando npm verifica el lote sin abrir conexión. El segundo carga dos veces en memoria. Tras configurar una base de desarrollo con la migración, usa Bash e introduce la URI PostgreSQL de desarrollo con verificación TLS (sslmode=verify-full y CA de Supabase configurada). No uses una variable VITE_ para la URI.

```bash
read -rsp 'URI PostgreSQL de desarrollo ' DATABASE_URL
echo
DATABASE_URL="$DATABASE_URL" npm run import -- --apply private/trip.json private/Thailand_2026_Food_Library.json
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

Travel Libraries necesita un adaptador cuando llegue el esquema. Para CSV se prevé una hoja por tipo y otra de enlaces, UTF-8, valores complejos serializados como JSON y conversión al mismo validador antes de escribir.
