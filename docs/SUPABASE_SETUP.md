# Supabase de desarrollo

1. Usa un proyecto de pruebas vacío. En SQL Editor ejecuta una vez el contenido de supabase/migrations/202612140001_foundation.sql. Requiere auth.users, auth.uid(), anon y authenticated de Supabase. No ejecutar en producción.
2. En Authentication activa Email y contraseña, desactiva el registro abierto y configura Site URL para el origen local que imprime Vite. Crea dos usuarios de prueba confirmados desde Users. Crea un tercero sin membresía. Copia sus UUID.
3. En la raíz copia .env.example a .env.local y rellena VITE_SUPABASE_URL con la URL HTTPS del proyecto y VITE_SUPABASE_PUBLISHABLE_KEY con la clave sb_publishable_ de API Keys. Nunca uses service_role. Reinicia npm run dev.
4. Sigue [la guía](IMPORT_GUIDE.md) para cargar primero un viaje ficticio. Con el UUID impreso y los dos UUID autorizados sustituye los marcadores y ejecuta en SQL Editor

```sql
insert into public.trip_members(trip_id,user_id) values
('<viaje>','<usuario1>'),('<viaje>','<usuario2>') on conflict do nothing;
```

5. Inicia sesión por separado con los tres usuarios. Los dos primeros deben ver el mismo diagnóstico. El tercero debe ver una lista vacía. Comprueba con la API REST usando el JWT del tercero que consultar records del viaje devuelve [] y que insertar una fila se rechaza. Repite con otro viaje y miembros diferentes. SQL Editor como administrador omite RLS y no sirve para esta comprobación.
6. Solo tras verificar permisos carga datos privados en el entorno autorizado y asigna los miembros reales. La clave pública identifica el proyecto. El acceso depende de la sesión y de RLS.
