# PR-03 · Validación y publicación en GitHub Pages

## Privacidad antes de decidir la visibilidad

El repositorio era privado y Pages estaba desactivado durante la revisión. Mantener el repositorio privado. Si el plan de GitHub no admite Pages desde un repositorio privado, detener aquí la activación. Valorar un plan compatible o una publicación separada que solo contenga el frontend revisado. Un sitio de Pages puede ser público aunque su repositorio sea privado.

Se revisaron las ramas y etiquetas accesibles, los extremos de los PR anteriores y los nueve commits alcanzables hasta la base decff0b. El clon incluía el historial completo. Se examinaron los 65 contenidos únicos de archivo, las rutas, los mensajes, los metadatos de autoría y las descripciones actuales de los PR anteriores.

- Gitleaks 8.30.1 no detectó secretos en los cambios históricos. La revisión de archivos no encontró exportaciones privadas, comprobantes, localizadores de reserva, contraseñas reales ni claves privilegiadas. Los tokens literales de la prueba móvil son ficticios.
- **Quedan datos personales en el historial.** Hay un correo personal en seis commits. Versiones anteriores de la documentación y las pruebas revelan un nombre de pila, destino y fechas. También hay referencias personales o del viaje en las descripciones de los dos PR anteriores. La rama actual elimina esas referencias de los archivos vigentes. El cambio no purga versiones anteriores, ramas antiguas ni conversaciones.
- Ningún escáner garantiza ausencia absoluta. Antes de plantear un cambio de visibilidad, revisar también comentarios, adjuntos, registros y artefactos de Actions y referencias retenidas por GitHub. Sanear el historial requiere una decisión independiente y coordinación con los colaboradores. No se ha reescrito el historial.

## Activación manual

1. En [Settings → Actions → General](https://github.com/jozeless/vacaciones-app/settings/actions), comprobar que se permiten Actions y las acciones oficiales de GitHub. El flujo declara los permisos necesarios. No requiere conceder escritura general al token.
2. En [Settings → Secrets and variables → Actions → Variables](https://github.com/jozeless/vacaciones-app/settings/variables/actions) crear o actualizar dos **Repository variables** con **New repository variable**. Copiar solo el valor de cada línea, sin comillas. La integración de esta sesión recibió HTTP 403 al intentar configurarlas.
   - VITE_SUPABASE_URL contiene la URL HTTPS del proyecto sin barra final.
   - VITE_SUPABASE_PUBLISHABLE_KEY contiene únicamente la clave publicable con prefijo sb_publishable_.
3. En [Settings → Pages](https://github.com/jozeless/vacaciones-app/settings/pages), elegir **Build and deployment → Source → GitHub Actions**. Si aparece el entorno github-pages, restringir sus despliegues a main. Dejar el dominio personalizado vacío para la URL estándar de GitHub.
4. Tras revisar y fusionar manualmente PR-03, seguir **Actions → GitHub Pages**. Cada push a main ejecuta instalación reproducible, pruebas, TypeScript, compilación y control de dist. Solo se sube dist. Si se configuró Pages después de la fusión o se cambian variables, usar **Run workflow** en main para generar una compilación nueva.
5. En Pages verificar **Enforce HTTPS** cuando esté disponible. Abrir la URL que devuelva el paso de despliegue. La ruta prevista sin dominio personalizado es https://jozeless.github.io/vacaciones-app/. No distribuir el enlace hasta comprobar certificado, HTTPS y carga de recursos bajo esa ruta.
6. Probar en una ventana privada y en el móvil. Confirmar que se solicita acceso, iniciar sesión con una cuenta autorizada, revisar el selector, los cuatro módulos y el cierre de sesión. Probar ubicación solo con consentimiento. Comprobar que la API rechaza acceso anónimo y que una cuenta sin membresía no ve viajes. No repetir importaciones ni migraciones.

Los dos valores de Vite se incorporan al JavaScript visible en el navegador. No añadir contraseñas, cadenas de conexión o claves secretas. La autorización depende de Supabase Auth y RLS. El flujo no ejecuta SQL remoto. Los sitios bajo rutas distintas del mismo dominio github.io comparten origen y almacenamiento del navegador. La clave de sesión separada evita colisiones accidentales, pero no aísla frente a scripts del mismo origen. Revisar la confianza en los demás sitios de esa cuenta antes de usarla para datos privados.

## Evidencia local y recuperación

Se validó el YAML con actionlint 1.7.12. Pasaron npm ci, npm run typecheck, las cinco pruebas de npm test y la compilación con Node 24. La ausencia de configuración interrumpió el proceso como se esperaba. El control de publicación admite el HTML y los JS y CSS referenciados con rutas relativas. Gitleaks señaló una coincidencia en dist que se comprobó contra la clave publicable esperada.

En Chromium con emulación táctil de 375, 390 y 430 px se usó la ruta de proyecto simulada sobre HTTPS con la red interceptada. Pasaron la autenticación simulada, navegación, edición, reintento y aislamiento entre viajes. Para repetir con Playwright de Python y Chromium, ejecutar tras la compilación

```sh
BASE_PATH=/vacaciones-app/ WIDTH=375 python tests/mobile.py
```

Pendientes la ejecución alojada de Actions, el certificado y las pruebas desde dispositivos reales en Pages. Si el despliegue presenta problemas, revertir el cambio de frontend mediante PR y desplegar desde main. Si hay exposición inesperada, despublicar el sitio desde Settings → Pages mientras se investiga.
