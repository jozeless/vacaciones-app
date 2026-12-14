# PR-03 · Validación y publicación en GitHub Pages

## Dos repositorios independientes

- **vacaciones-app** conserva código, documentación, historial y PR en privado. Pages permanece desactivado aquí.
- **vacaciones-web** es un repositorio público nuevo con su propio historial. En la raíz de main solo recibe el archivo index.html compilado. GitHub Pages gratuito lo sirve por HTTPS. La transferencia manual mantiene la aprobación de cada publicación y evita credenciales entre repositorios.

## Privacidad

Se revisaron las ramas y etiquetas accesibles, los extremos de los PR anteriores y los nueve commits alcanzables hasta la base decff0b. El clon incluía el historial completo. Se examinaron los 65 contenidos únicos de archivo, las rutas, los mensajes, los metadatos de autoría y las descripciones actuales de los PR anteriores.

- Gitleaks 8.30.1 no detectó secretos en los cambios históricos. La revisión de archivos no encontró exportaciones privadas, comprobantes, localizadores de reserva, contraseñas reales ni claves privilegiadas. Los tokens literales de la prueba móvil son ficticios.
- **Quedan datos personales en el historial.** Hay un correo personal en seis commits. Versiones anteriores de la documentación y las pruebas revelan un nombre de pila, destino y fechas. También hay referencias personales o del viaje en las descripciones de los dos PR anteriores. La rama actual elimina esas referencias de los archivos vigentes. El cambio no purga versiones anteriores, ramas antiguas ni conversaciones.
- Ningún escáner garantiza ausencia absoluta. Antes de plantear un cambio de visibilidad, revisar también comentarios, adjuntos, registros y artefactos de Actions y referencias retenidas por GitHub. Sanear el historial requiere una decisión independiente y coordinación con los colaboradores. No se ha reescrito el historial.

## Primera publicación por el propietario

1. Desde [New repository](https://github.com/new) crear jozeless/vacaciones-web público y vacío, sin plantilla, README, licencia ni gitignore. No importar, bifurcar ni transferir el repositorio privado. Si el nombre está ocupado, comprobar el propietario y el contenido antes de continuar.
2. En la página inicial del nuevo repositorio elegir **uploading an existing file**. Subir solo index.html del paquete revisado. Si se descarga un ZIP, extraerlo primero. Comprobar el nombre en minúsculas, el correo de autoría noreply de GitHub y confirmar el commit en main. No subir el ZIP, dist completo, .env, variables de Actions, SQL ni otros archivos.
3. En [Settings → Pages de vacaciones-web](https://github.com/jozeless/vacaciones-web/settings/pages) elegir **Deploy from a branch**, **main**, **/(root)** y **Save**. Dejar vacío el dominio personalizado y comprobar **Enforce HTTPS** cuando esté disponible.
4. Esperar al despliegue de Pages en el repositorio público. Abrir la dirección indicada por GitHub, prevista en https://jozeless.github.io/vacaciones-web/. Verificar HTTPS, inicio de sesión, viajes autorizados y cierre de sesión en móvil y ventana privada. Para volver atrás, revertir el último commit público de actualización o volver a subir el HTML anterior.

La configuración pública de Supabase se incorpora en la compilación. No se requieren cambios en Supabase ni en KB WODS. La clave publicable y el código del cliente son visibles. La privacidad de las filas depende de Auth y RLS. Las rutas bajo el mismo dominio github.io comparten origen del navegador. La clave de sesión separada evita colisiones accidentales, pero no protege de scripts de otras aplicaciones bajo ese mismo origen. Revisar la confianza en los demás sitios de la cuenta.

## Actualizaciones desde el origen privado

Después de fusionar PR-03 manualmente, el flujo **Preparar vacaciones-web** se ejecuta en cada push a main o desde **Run workflow** en main. El trabajo solo necesita lectura del repositorio. Usa Node 24, npm ci, pruebas y npm run package:web. No tiene permisos de despliegue. Antes de usarlo, configurar en [Actions → Variables](https://github.com/jozeless/vacaciones-app/settings/variables/actions) del repositorio privado las dos variables de repositorio VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Esta integración no tenía permisos para gestionarlas. La primera publicación con el archivo entregado no necesita este paso.

En Actions, descargar el artefacto vacaciones-web de la ejecución correcta dentro de siete días. Extraer index.html y comprobar su SHA-256 contra el registro de compilación. En vacaciones-web elegir **Add file → Upload files** y reemplazar únicamente index.html en la raíz de main. Al confirmar, Pages publica la nueva versión. Cada actualización deja un commit únicamente con la versión pública.

El trabajo privado consume minutos y almacenamiento de Actions. Para limitarse a la cuota gratuita, mantener bloqueado el gasto adicional. Como alternativa sin consumir Actions privados, con Node 24 y los dos valores públicos en .env.local ejecutar en el checkout privado

```sh
npm ci
npm test
npm run package:web
```

Usar solo dist/index.html. El archivo incluye CSS y JavaScript integrados. Un npm run build normal genera archivos separados y no sirve para este procedimiento. Nunca usar un token, contraseña ni clave de servicio como variable VITE_.

## Validación de PR-03

Pasaron actionlint, la instalación limpia, TypeScript y las cinco pruebas de Node. Dos compilaciones independientes, una desde archivos versionados con variables de entorno y otra con .env.local, generaron el mismo SHA-256. Se verificó el ZIP con una sola entrada y se revisó el HTML. La única alerta de Gitleaks en el paquete correspondía exactamente a la clave publicable esperada.

Chromium con emulación táctil y API interceptada completó la navegación en la ruta HTTPS simulada /vacaciones-web/ a 375 y 430 px sin solicitar recursos locales adicionales. Para repetir después de npm run package:web con Python, Playwright y Chromium

```sh
SINGLE_HTML=1 BASE_PATH=/vacaciones-web/ WIDTH=375 python tests/mobile.py
```

Quedan pendientes la ejecución de Actions en GitHub, la publicación por el propietario y las pruebas reales en la URL de Pages.
