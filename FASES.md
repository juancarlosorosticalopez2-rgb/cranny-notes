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

> Nota: como el contenido original del sitio de Google no es accesible (se carga por JS), las notas de ejemplo y la estructura de contenido se definen como parte del MVP. Puedes indicar si deseas importar contenido específico.
