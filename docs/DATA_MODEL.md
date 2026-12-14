# Modelo de datos

- auth.users gestiona identidades. public.vac_trips tiene UUID y slug único estable. public.vac_trip_members une usuario y viaje. Solo administración crea viajes y gestiona altas y bajas. Cada miembro ve su propia afiliación y puede leer y editar el contenido compartido.
- public.vac_records tiene UUID interno y clave única (trip_id, kind, source_id). data es un objeto JSONB para preservar los campos originales, listas, horarios y valores null. La base valida identidad y pertenencia. El importador valida el formato de días y Food. El adaptador Travel v1 comprueba referencias, precios, coordenadas, zonas horarias y escalas antes de escribir.
- public.vac_links une dos UUID con un nombre de relación y metadatos. Dos claves externas compuestas fuerzan el mismo viaje. Eliminar un registro elimina sus enlaces. Los índices admiten búsqueda por viaje, tipo, destino y usuario.

| Tipos | Uso |
|---|---|
| destination, place, hotel | Ciudad, punto y alojamiento |
| day, slot | Fecha local y elemento ordenado por bloque y posición |
| activity, restaurant, event | Bibliotecas y eventos especiales |
| mode, route, flight | Medio, trayecto y vuelo |
| expense, budget, info | Gastos y presupuestos con importe y moneda en data, información útil |
| anchor, offer, recommendation, source | Puntos de proximidad, ofertas, recomendaciones y procedencia Food |

day → stay → hotel, day → includes → slot y slot → uses → registro. La relación compatible une activity con restaurant. near une anchor con restaurant y conserva los tiempos de acceso. Una proximidad no garantiza apertura ni disponibilidad. Los identificadores internos de bloques se derivan de fecha, bloque y posición para la importación. Los registros sin ID de fuente usan una clave derivada, por ejemplo el índice de una fuente de Food. Mantén su orden al actualizar.

## Travel Libraries v1
El slug se coteja con trip_id del lote. La base asigna el UUID interno. info/travel-v1 conserva la ficha de viaje, manifiesto, versión de verificación, columnas e informe de origen. Los prefijos context:, mapping: y pending: en info separan los contextos, equivalencias y pendientes. El tipo mode o route procede de record_type. Las fuentes de Travel conservan sus identificadores.

Los enlaces compatible guardan match_types, context_ids, origin_place_ids, event_id y tiempos opcionales. Se cotejan con restaurant_ids de cada actividad. Las relaciones near se resuelven de anchor a place mediante resolves. Para sugerir un restaurante, filtrar además por comida, fecha, excepciones y horario. No inferir un tiempo a pie de una coincidencia de zona. Las ofertas sin restaurante conservan null. Los destinos previstos de rutas pendientes no se deben presentar como confirmados.

## Aislamiento en public
Los índices explícitos vac_members_by_user y vac_incoming y los nombres automáticos de restricciones e índices parten de vac_. Las políticas vac_own_membership, vac_member_trips, vac_member_records y vac_member_links se aplican al rol authenticated. Cada usuario solo consulta su propia membresía. Las escrituras de contenido verifican tanto la fila previa como la nueva. La FK de public.vac_trip_members a auth.users elimina la membresía si el administrador elimina la identidad compartida. Retirar una membresía no elimina al usuario.
