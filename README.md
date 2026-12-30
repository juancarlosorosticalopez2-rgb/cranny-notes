# CrannyNotes — Notas Privadas

Plataforma de notas privadas construida a partir del sitio de Google
[sites.google.com/view/velumnotasprivadas/](https://sites.google.com/view/velumnotasprivadas/).

## Identidad visual (extraída del sitio de Google)

- **Título:** CrannyNotes — Notas privadas
- **Tipografía:** Lato, sans-serif
- **Color primario:** teal azulado `#226e93` (botones, títulos, acentos)
- **Fondo:** blanco / gris claro `#f2f2f2`
- **Texto oscuro:** `#212121`
- **Diseño:** limpio, espacioso, responsivo y moderno

## Fases de desarrollo

Consulta [`FASES.md`](./FASES.md) para el roadmap detallado por fases.

## Estructura del repositorio

```
CRANNY-NOTAS PRIVADAS/
├── README.md
├── FASES.md
├── phase-1/          # MVP frontend (HTML/CSS/JS + localStorage)
├── phase-2/          # Backend API + autenticación + base de datos
├── phase-3/          # Funcionalidades avanzadas (rich text, etiquetas, búsqueda, export)
└── phase-4/          # PWA, despliegue, móvil, pruebas
```

## Comenzar (Fase 1)

La Fase 1 es un frontend 100% estático que funciona abriendo `phase-1/index.html` en el navegador. No requiere servidor ni instalación.

```bash
cd "/home/kako/VELUM-NOTAS PRIVADAS/CrannyNotes/phase-1"
# Abrir index.html en el navegador
```

## Comenzar (Fase 4 — PWA y producción)

```bash
cd "/home/kako/VELUM-NOTAS PRIVADAS/CrannyNotes/phase-4/server"
npm install
npm test
npm start
# Abrir http://localhost:3000
```

Para despliegue con Docker, Nginx y HTTPS consulta [`phase-4/docs/DEPLOY.md`](./phase-4/docs/DEPLOY.md).

## Cifrado de notas protegidas (clave local)

Además del aislamiento por usuario (JWT), CrannyNotes permite proteger cada nota
con una clave propia mediante cifrado de extremo a extremo **en el navegador**:

- Algoritmo **AES-GCM 256** con clave derivada por **PBKDF2-SHA256** (150 000
  iteraciones) y sal aleatoria por nota.
- La clave y el texto plano **nunca salen del navegador**: el servidor y
  `localStorage` solo almacenan el sobre
  `crannyenc:v1:<base64(JSON({v,s,i,d}))>` en `title`/`content`
  (`title` pasa a `🔒 Nota privada`).
- El texto plano y la `CryptoKey` viven solo en memoria durante la sesión
  (mapa `noteSecrets`); al recargar, cerrar sesión o pulsar **Bloquear ahora**
  la nota vuelve a quedar cifrada.
- **Cambiar clave** re-cifra la nota con una clave y sal nuevas directamente
  (menú contextual y paleta de comandos), sin guardar texto plano intermedio.
- El autoguardado de una nota abierta se vuelve a cifrar con la misma clave;
  el historial de versiones no guarda texto plano de notas protegidas.
- La exportación **JSON** conserva siempre los sobres cifrados (copia de
  seguridad segura e importable); Markdown/TXT exportan el contenido legible
  solo si la nota está desbloqueada y usan un marcador si sigue bloqueada.
- La duplicación de una nota protegida crea una copia igualmente cifrada.
- **Sin recuperación:** si olvidas la clave de una nota, su contenido no se
  puede recuperar.

La implementación está en
[`phase-4/client/js/note-crypto.js`](./phase-4/client/js/note-crypto.js) y la
integración en `phase-4/client/js/app-api.js` (diálogo `#keyDialog` en
`app.html`).
