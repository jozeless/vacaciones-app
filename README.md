# Vacaciones en familia

PR-01 comparte la infraestructura Supabase de KB WODS y utiliza tablas vac_ independientes. Antes de instalar, revisa [la inspección previa](supabase/inspect.sql) y [el procedimiento de convivencia](docs/SUPABASE_SETUP.md).

PR-01 prepara la autenticación, el selector de viajes y el diagnóstico por tipo de registro. Cada viaje se añade con datos privados. El frontend no requiere cambios por destino.

Con Node 24 y npm, desde la raíz del repositorio ejecuta

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run dev
```

Sin configuración, el acceso queda desactivado y se muestra un aviso. Para iniciar sesión sigue [Supabase](docs/SUPABASE_SETUP.md). El build usa rutas relativas para GitHub Pages. Solo se distribuiría dist/ y aún no hay despliegue.

Consulta [arquitectura](docs/ARCHITECTURE.md), [modelo](docs/DATA_MODEL.md), [importación](docs/IMPORT_GUIDE.md) y [validación](docs/PR01_VALIDATION.md).
