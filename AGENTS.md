# Desarrollo
Trabaja en el checkout existente. Usa Node 24 y npm ci. Antes de entregar ejecuta npm test, npm run typecheck y npm run build.
Mantén el cliente en src y los importadores en scripts. Guarda originales y exportaciones en private/ fuera de Git. No incluyas datos familiares, secretos ni credenciales de administración en src, pruebas públicas, logs o commits.
Usa trip_id en todas las relaciones y prueba RLS con viajes ficticios. Añade migraciones nuevas tras publicar una versión. No migres producción ni despliegues sin autorización. Espera la revisión de PR-01 antes de iniciar PR-02.
