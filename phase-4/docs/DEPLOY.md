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

## 6. Despliegue en PaaS (Railway / Render)

- **Root Directory**: `phase-4/server` (o usa el `phase-4/Dockerfile` directamente).
- **Build Command**: `npm ci --omit=dev`
- **Start Command**: `node server.js`
- **Disk / Volume**: monta un volumen persistente en `/app/server/data` para conservar `cranny.db` y `uploads/`.
- **Healthcheck Path**: `/api/health`

## 7. Pruebas y calidad

```bash
cd phase-4/server
npm install
npm run lint
npm test
```
