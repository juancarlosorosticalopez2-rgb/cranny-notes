# Roadmap por fases — CrannyNotes — Notas Privadas

El sitio de origen es una página de Google Sites con contenido renderizado por JavaScript, por lo que no se pudo extraer su contenido interno. Se reconstruye la plataforma desde cero respetando su identidad visual y añadiendo las mejoras que una plataforma de notas privadas necesita.

---

## Fase 1 — MVP frontend (estático, localStorage)

**Objetivo:** Una aplicación de notas privada funcional al abrir un archivo HTML, sin servidor.

- [ ] Estructura de carpetas y documentación
- [ ] Página de inicio estilo Google Sites (hero, navegación, CTA)
- [ ] Panel de notas (listado, tarjetas, vacía)
- [ ] Crear, editar, eliminar notas (CRUD)
- [ ] Persistencia en `localStorage` (datos sobreviven al recargar)
- [ ] Búsqueda y filtrado de notas
- [ ] Diseño responsivo (móvil, tablet, escritorio)
- [ ] Tema claro/oscuro opcional
- [ ] Notificaciones (toasts) y estados vacíos

**Entregable:** `phase-1/index.html` + CSS + JS, probado en navegador.

---

## Fase 2 — Backend, autenticación y base de datos ✅ COMPLETADA

**Objetivo:** Multiusuario real, notas guardadas en la nube y acceso seguro.

- [x] Servidor Node.js + Express
- [x] Base de datos SQLite
- [x] Registro e inicio de sesión (JWT)
- [x] API REST: notas (CRUD), usuarios, etiquetas
- [x] Protección de rutas (solo el dueño ve sus notas)
- [x] CORS, validación de entrada, rate limiting básico
- [x] Script de migración desde `localStorage`
- [x] Cliente adaptado que consume la API (misma visual que Fase 1)

**Entregable:** `phase-2/server/` con API funcional + `phase-2/client/` con frontend conectado.

---

## Fase 3 — Funcionalidades avanzadas ✅ COMPLETADA

**Objetivo:** Convertirlo en una plataforma de notas potente.

- [x] Editor de texto enriquecido (Markdown + preview en tiempo real)
- [x] Etiquetas y categorías (CRUD completo, filtrado por etiqueta)
- [x] Notas favoritas y archivadas (ya en Fase 2)
- [x] Búsqueda de texto completo (ya en Fase 2)
- [x] Exportación (JSON, Markdown, TXT)
- [x] Importación desde archivos
- [x] Recordatorios y fechas de vencimiento
- [x] Adjuntos de archivos (imágenes, documentos)

**Entregable:** `phase-3/` con servidor independiente y cliente con nuevas funcionalidades.

---

## Fase 4 — PWA, despliegue y calidad ✅ COMPLETADA

**Objetivo:** App instalable, desplegada y lista para producción.

- [x] Progressive Web App (service worker, manifest, instalable, offline)
- [x] Diseño móvil primero (PWA responsive)
- [x] Despliegue (Docker, docker-compose, nginx, Railway/Render/DigitalOcean)
- [x] HTTPS (configuración nginx + Let's Encrypt documentada)
- [x] Pruebas (unitarias con Jest, integración con Supertest)
- [x] Linter (ESLint), formateador (Prettier), CI (GitHub Actions)
- [x] Documentación de despliegue (docs/DEPLOY.md)

**Entregable:** `phase-4/` con PWA completa, servidor integrado, configuración de despliegue, tests y CI.

---

## Fase 5 — Cifrado de notas con clave (cliente) ✅ COMPLETADA

**Objetivo:** que cada nota pueda protegerse con una clave propia y que el servidor solo almacene datos cifrados, sin depender de la contraseña de la cuenta.

- [x] Módulo `js/note-crypto.js`: AES-GCM 256 + PBKDF2-SHA256 (150 000 iteraciones), sal e IV aleatorios
- [x] Formato de sobre versionado `crannyenc:v1:<base64(JSON)>` en `title`/`content`
- [x] Diálogo de clave (crear con confirmación / desbloquear con reintento) en `app.html`
- [x] Activar/quitar protección desde Propiedades y el menú contextual de la tarjeta
- [x] Pantalla de nota bloqueada con pista de seguridad y estado en la barra
- [x] Re-cifrado automático del autoguardado y de `patchNoteProp` en notas abiertas
- [x] El texto plano y la `CryptoKey` solo viven en memoria (`noteSecrets`); se limpian al salir de sesión o cambiar de cuenta
- [x] Acciones **Bloquear ahora**, **Cambiar clave** y **Bloquear todas** (menú contextual y paleta de comandos)
- [x] Cambio de clave con re-cifrado directo (sin persistir texto plano intermedio)
- [x] Duplicado de notas protegidas: la copia hereda el cifrado y el sufijo “(copia)” interno
- [x] Exportación segura: JSON conserva sobres cifrados; MD/TXT usan marcador si la nota sigue bloqueada
- [x] Importación JSON: los sobres `crannyenc:v1` se preservan sin envolver en HTML y restauran `locked`
- [x] Búsqueda: el contenido cifrado no se indexa (solo título visible y etiquetas)
- [x] Guardia de autoguardado y barra de formato inactiva con la nota bloqueada (evita borrar el sobre)
- [x] Service worker `cranny-pwa-v4.4` con `note-crypto.js` en el precache
- [x] `.dockerignore` en `phase-4/` para no copiar `node_modules`/datos del host en la imagen (corrige el despliegue Docker/Render con `better-sqlite3`)
- [x] Verificado en navegador (modo local y modo API) y suite Jest en verde (12/12)

**Entregable:** `phase-4/client/js/note-crypto.js` + integración en `app-api.js`, `storage-api.js`, `app.html`, `style.css` y `sw.js`.

---

> Nota: como el contenido original del sitio de Google no es accesible (se carga por JS), las notas de ejemplo y la estructura de contenido se definen como parte del MVP. Puedes indicar si deseas importar contenido específico.
