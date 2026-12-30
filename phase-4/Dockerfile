FROM node:22-alpine

WORKDIR /app

# Dependencias de compilación para better-sqlite3 en Alpine
RUN apk add --no-cache python3 make g++

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY server/ ./server/
COPY client/ ./client/

WORKDIR /app/server

RUN mkdir -p /app/server/data/uploads

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/server/data/cranny.db
ENV UPLOAD_DIR=/app/server/data/uploads

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
