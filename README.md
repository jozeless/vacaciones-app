# Vacaciones en familia

PR-01 comparte la infraestructura Supabase de KB WODS y utiliza tablas vac_ independientes. Antes de instalar, revisa [la inspección previa](supabase/inspect.sql) y [el procedimiento de convivencia](docs/SUPABASE_SETUP.md).

PR-02 mantiene el selector y añade Hoy, Itinerario, Bibliotecas y Budget. Consulta la [guía de uso y validación](docs/PR02_VALIDATION.md). La creación de viajes requiere una propuesta SQL separada y pendiente de aprobación. Para viajes ya instalados no repitas migraciones ni importaciones. Cada viaje se añade con datos privados. El frontend no requiere cambios por destino.

Con Node 24 y npm, desde la raíz del repositorio ejecuta

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run dev
```

Sin configuración, el acceso queda desactivado y se muestra un aviso. Para iniciar sesión sigue [Supabase](docs/SUPABASE_SETUP.md). El build usa rutas relativas para GitHub Pages. Solo se distribuye el index.html autónomo generado por npm run package:web.

Consulta [arquitectura](docs/ARCHITECTURE.md), [modelo](docs/DATA_MODEL.md), [importación](docs/IMPORT_GUIDE.md) y [validación](docs/PR01_VALIDATION.md).

## GitHub Pages

Consulta la [revisión de privacidad y los pasos de activación](docs/PR03_DEPLOYMENT.md) antes de publicar. El flujo de main prepara un artefacto privado. Solo se sube manualmente su index.html al repositorio público independiente vacaciones-web. Mantén vacaciones-app privado.
