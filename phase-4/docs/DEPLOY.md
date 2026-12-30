# Guía de Despliegue — CrannyNotes (Fase 4 — PWA + Producción)

Esta guía cubre el despliegue de **CrannyNotes — Notas Privadas** (backend Node.js + Express + SQLite y frontend PWA) en entornos de producción.

## 1. Requisitos previos

- Node.js 20+ (recomendado Node 22 LTS)
- Opcional: Docker y Docker Compose
- Dominio propio y Nginx (para HTTPS con Let's Encrypt)

## 2. Variables de entorno

Copia `phase-4/server/.env.example` a `phase-4/server/.env` y configura:

- `NODE_ENV=production`
- `PORT=3000`
- `DB_PATH=./data/cranny.db`
- `UPLOAD_DIR=./data/uploads`
- `JWT_SECRET`: genera un secreto largo y aleatorio (`openssl rand -hex 32`)
- `JWT_EXPIRES=7d`

## 3. Despliegue con Docker (recomendado)

Desde `phase-4/`:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
docker compose up -d --build
```

La base de datos SQLite y los archivos adjuntos se persisten en el volumen `cranny_data`.
Verifica el estado en `http://localhost:3000/api/health`.

## 4. Despliegue manual (VPS / DigitalOcean)

```bash
cd phase-4/server
npm ci --omit=dev
cp .env.example .env
# Edita .env con tu JWT_SECRET
npm start
```

Se recomienda usar `pm2` o `systemd` para mantener el proceso activo tras reinicios.

## 5. HTTPS con Nginx y Let's Encrypt

1. Copia `phase-4/nginx/cranny.conf` a `/etc/nginx/sites-available/cranny.conf` y reemplaza `cranny.example.com` por tu dominio.
2. Activa el sitio:
   ```bash
   sudo ln -s /etc/nginx/sites-available/cranny.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
3. Obtén el certificado SSL gratuito con Certbot:
   ```bash
   sudo certbot --nginx -d cranny.example.com
   ```

## 6. Despliegue en Render (URL pública)

El repositorio incluye un **Blueprint** (`render.yaml` en la raíz) que usa el
`Dockerfile` de `phase-4/`. Es la vía recomendada.

### Opción A — Un clic (Blueprint)

1. Sube los cambios a GitHub (`git push origin main`).
2. Abre:

   ```
   https://render.com/deploy?repo=https://github.com/<TU-USUARIO>/cranny-notes
   ```

3. Inicia sesión en Render y confirma el servicio **cranny-notes**. Render lee
   `render.yaml`, construye la imagen Docker (compila `better-sqlite3` en Alpine)
   y despliega.
4. Al terminar, Render te da la URL `https://cranny-notes.onrender.com`
   (o con un sufijo si el nombre ya está ocupado).

### Opción B — Manual desde el panel

- **New → Web Service** → conecta el repositorio `cranny-notes`.
- **Language/Runtime:** Docker.
- **Dockerfile Path:** `./phase-4/Dockerfile`
- **Docker Build Context:** `./phase-4`
- **Health Check Path:** `/api/health`
- **Variables de entorno** (el Blueprint ya las define):
  - `NODE_ENV=production`
  - `PORT=3000` (el servidor escucha en `0.0.0.0`; Render también puede inyectar su propio `PORT`)
  - `JWT_SECRET=` (Render lo genera aleatorio con `generateValue: true`)
  - `JWT_EXPIRES=7d`
  - `DB_PATH=/app/server/data/cranny.db`
  - `UPLOAD_DIR=/app/server/data/uploads`

### Aviso importante sobre el plan **Free**

- El servicio free se **duerme tras inactividad** y tarda unos segundos en
  despertar (la primera petición puede fallar por tiempo de espera; reintenta).
- El sistema de archivos es **efímero**: la base SQLite (`cranny.db`) y los
  archivos subidos se **borran en cada despliegue/reinicio**. Las cuentas y notas
  sincronizadas en el servidor no persisten. La app sigue siendo totalmente
  usable en **modo local** (las notas y el cifrado viven en el navegador).
- Para conservar cuentas, notas en la nube y adjuntos: usa una instancia de pago
  y añade un **Persistent Disk** montado en `/app/server/data`
  (Render → Disks; el Blueprint puede incluir un bloque `disk:`).

### Railway / otro PaaS

- **Root Directory:** `phase-4/server` (o construye con `phase-4/Dockerfile`).
- **Build Command:** `npm ci --omit=dev`
- **Start Command:** `node server.js`
- **Volume:** monta un volumen persistente en `/app/server/data`.
- **Healthcheck Path:** `/api/health`

## 7. Pruebas y calidad

```bash
cd phase-4/server
npm install
npm run lint
npm test
```
