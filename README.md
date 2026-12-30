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
