# Modelo de datos

- auth.users gestiona identidades. trips tiene UUID y slug único estable. trip_members une usuario y viaje. Solo administración crea viajes y gestiona altas y bajas. Cada miembro ve su propia afiliación y puede leer y editar el contenido compartido.
- records tiene UUID interno y clave única (trip_id, kind, source_id). data es un objeto JSONB para preservar los campos originales, listas, horarios y valores null. La base valida identidad y pertenencia. El importador valida el formato de días y Food. Los campos específicos del futuro diccionario siguen pendientes.
- links une dos UUID con un nombre de relación y metadatos. Dos claves externas compuestas fuerzan el mismo viaje. Eliminar un registro elimina sus enlaces. Los índices admiten búsqueda por viaje, tipo, destino y usuario.

| Tipos | Uso |
|---|---|
| destination, place, hotel | Ciudad, punto y alojamiento |
| day, slot | Fecha local y elemento ordenado por bloque y posición |
| activity, restaurant, event | Bibliotecas y eventos especiales |
| mode, route, flight | Medio, trayecto y vuelo |
| expense, budget, info | Gastos y presupuestos con importe y moneda en data, información útil |
| anchor, offer, recommendation, source | Puntos de proximidad, ofertas, recomendaciones y procedencia Food |

day → stay → hotel, day → includes → slot y slot → uses → registro. La relación compatible une activity con restaurant. near une anchor con restaurant y conserva los tiempos de acceso. Una proximidad no garantiza apertura ni disponibilidad. Los identificadores internos de bloques se derivan de fecha, bloque y posición para la importación. Los registros sin ID de fuente usan una clave derivada, por ejemplo el índice de una fuente de Food. Mantén su orden al actualizar.
