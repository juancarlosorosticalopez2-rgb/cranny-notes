# CrannyNotes — Notas privadas cifradas

Plataforma de notas privadas con cifrado del lado del cliente (estilo Notesnook). El servidor nunca ve el contenido de tus notas en texto plano.

## Características

- ✅ **Autenticación JWT** — Registro e inicio de sesión seguros
- ✅ **Notas cifradas** — El contenido se cifra en tu navegador antes de enviarse al servidor (Web Crypto API, AES-GCM)
- ✅ **Aislamiento por usuario** — Cada usuario solo ve sus propias notas
- ✅ **CRUD completo** — Crear, editar, eliminar notas
- ✅ **Favoritas y archivadas** — Organiza tus notas
- ✅ **Búsqueda** — Busca por título o contenido
- ✅ **Tema claro/oscuro**
- ✅ **PWA instalable** — Funciona como app nativa en escritorio y móvil
- ✅ **Offline** — Las notas se guardan localmente y se sincronizan al reconectar

## Despliegue en Render

### Opción 1: Despliegue automático desde GitHub

1. Sube este repositorio a GitHub
2. Ve a [Render](https://render.com) y crea un nuevo "Web Service"
3. Conecta tu repositorio de GitHub
4. Render detectará automáticamente el archivo `render.yaml`
5. Configura las variables de entorno si es necesario:
   - `NODE_ENV=production`
   - `JWT_SECRET` (Render lo genera automáticamente si usas `generateValue: true`)
6. Haz clic en "Create Web Service"

### Opción 2: Despliegue manual

```bash
# Clonar el repositorio
git clone <tu-repositorio>
cd CrannyNotes/backend

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tu JWT_SECRET

# Iniciar en desarrollo
npm run dev

# O en producción
npm start
```

El servidor estará disponible en `http://localhost:3000` (desarrollo) o en la URL que te asigne Render (producción).

## Arquitectura de cifrado (estilo Notesnook)

CrannyNotes cifra el contenido de las notas **antes de enviarlo al servidor**:

1. Al registrarte o iniciar sesión, tu contraseña se usa para derivar una clave de cifrado (PBKDF2 + AES-GCM)
2. Cada nota se cifra en tu navegador antes de guardarse en la base de datos
3. El servidor solo almacena texto cifrado — nunca puede leer el contenido de tus notas
4. Al iniciar sesión, las notas se descifran en tu navegador usando tu contraseña

**Importante:** Si olvidas tu contraseña, no se pueden recuperar las notas cifradas, ya que el servidor no tiene forma de descifrarlas.

## Estructura del proyecto

```
CrannyNotes/
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── server.js
│   ├── config/db.js
│   ├── models/User.js
│   ├── models/Note.js
│   ├── routes/auth.js
│   ├── routes/notes.js
│   └── middleware/auth.js
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── app.js
│       └── crypto.js
├── render.yaml
├── .gitignore
└── README.md
```

## Soporte

Si tienes problemas con el despliegue en Render, verifica:
1. Que el `buildCommand` sea `cd backend && npm install`
2. Que el `startCommand` sea `cd backend && npm start`
3. Que la variable `JWT_SECRET` esté configurada
# cranny-notes
