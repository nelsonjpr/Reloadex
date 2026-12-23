# Reloadex — monorepo migrado

Réplica de **Reloadex** (`D:\Trabajo\Reloadex\`) con arquitectura escalable:

- `Frontend/` — React + Vite (UI idéntica a la fuente, datos vía API).
- `Backend/` — Python FastAPI (lectura pública + admin protegido).
- `Docs/` — plan, inventario, esquema y decisiones.

El contenido editable es **solo español** y la fuente de verdad pasa a ser la API + Supabase. Los sprites, sonidos y assets siguen siendo archivos estáticos servidos por el frontend.

> **Créditos:** Pokémon Reloaded es un fangame creado por **F3R**. Reloadex es una herramienta no oficial hecha por la comunidad.

---

## 🚀 Setup Rápido

**¿Primera vez configurando Supabase?** → Ve a [`SETUP_SUPABASE.md`](./SETUP_SUPABASE.md) para una guía paso a paso de 10 minutos.

**¿Quieres probar sin Supabase primero?** → Salta al apartado "Arrancar en modo local" abajo.

## Validar cambios

Desde la raíz del repositorio, ejecuta las pruebas del backend y el build de producción del frontend:

```bash
cd Backend
python -m unittest discover -s tests -v
cd ..\Frontend
npm ci
npm test
npm run build
```

GitHub Actions ejecuta estas mismas verificaciones en cada push y pull request.

---

## 1) Arrancar en modo local (sin Supabase)

El modo local es el por defecto: el backend lee `Backend/data/*.json` (copia exacta del repo fuente) y los `PATCH` del admin escriben en `Backend/data/_overrides/*.json`.

```bash
# Terminal 1 — API
cd D:\Trabajo\Juegos\Reloadex\Backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --port 8000
```

```bash
# Terminal 2 — Frontend
cd D:\Trabajo\Juegos\Reloadex\Frontend
npm install
copy .env.example .env.local
npm run dev
```

- Frontend: <http://localhost:5173>
- API docs (OpenAPI): <http://localhost:8000/docs>
- Healthcheck: <http://localhost:8000/api/health>

Si el frontend está en otro puerto, ajusta `API_CORS_ORIGINS` en `Backend/.env`.

### Admin en modo local

Pulsa `/` o `Ctrl+K` en la app y escribe **administración**. Si usas `RELOADEX_STORAGE=local`, define tus propias credenciales en `Backend/.env`:

- `DEV_ADMIN_EMAIL`
- `DEV_ADMIN_PASSWORD`
- `DEV_ADMIN_TOKEN` (genera uno propio, por ejemplo con `python -c "import secrets; print(secrets.token_urlsafe(24))"`)

No hay valores por defecto: sin ellos el login responde `503`. En producción se usa Supabase y estas variables no se aplican.

Al entrar, el panel ofrece **Modo edición**: la aplicación se ve igual que la Pokédex normal, pero cada campo editable lleva un lápiz. Desde la ficha de cualquier Pokémon puedes cambiar nombre, tipos, descripción, categoría, altura, peso, etiqueta de forma, los 6 stats base y la pestaña **Área** (zonas de captura, intercambios y notas). El botón «Panel» de la barra inferior abre la edición avanzada de habilidades, movimientos, objetos y misiones. Tras guardar, el store del frontend se refresca y el cambio aparece en todas las vistas sin recargar.

---

## 2) Conectar Supabase

1. Crea un proyecto en <https://supabase.com> y activa **Email/Password** en Auth.
2. En el SQL Editor, ejecuta `Backend/db/migrations/001_init.sql` (idempotente). Si tu proyecto ya tenía esa migración aplicada, ejecuta también `Backend/db/migrations/002_lock_app_meta.sql` para blindar los borradores del admin.
3. Copia `Backend/.env.example` a `Backend/.env` y rellena:

   ```env
   RELOADEX_STORAGE=supabase
   SUPABASE_URL=https://TU-PROYECTO.supabase.co
   SUPABASE_ANON_KEY=...        # pública; la usa el backend para /auth/login y /auth/refresh
   SUPABASE_SERVICE_ROLE_KEY=... # SOLO backend, nunca VITE_*
   SUPABASE_JWT_SECRET=...      # Project Settings > API > JWT Settings (HS256)
   API_CORS_ORIGINS=https://TU-FRONTEND
   ```

4. Siembra los datos y verifica conteos:

   ```bash
   cd Backend
   python scripts/seed_supabase.py            # upsert idempotente
   python scripts/seed_supabase.py --verify-only
   python scripts/seed_supabase.py --dry-run  # conteos esperados, sin red
   ```

5. Crea el usuario admin en Supabase Auth (email + contraseña) y dale rol:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'tu@correo.com');
   ```

6. Usa esas credenciales en el panel «Administración». El backend valida el JWT y comprueba `profiles.role = 'admin'`; las políticas RLS refuerzan lo mismo en BD.

> `PyJWT[crypto]` ya está en `requirements.txt`: si el proyecto Supabase usa tokens RS256/JWKS, el backend los verifica automáticamente contra el JWKS público. `SUPABASE_JWT_SECRET` solo hace falta para tokens HS256.

### Conteos esperados tras el seed

Pokémon **1566**, habilidades **315**, movimientos **866**, objetos **821**, misiones **144**, puzzles **7** (128 preguntas), caras **372**, capítulos de guía **77**, documentos **18**. Se comprueban con `GET /api/v1/health`.

---

## 3) Build y APK (Capacitor)

`android/` ya vive en `Frontend/android/` y `capacitor.config.json` apunta a `webDir: dist`.

```bash
cd Frontend
npm run build
npm run apk:debug     # o npm run apk:release
```

Para una APK que consuma el admin y la API remotas, genera `Frontend/.env.local` con:

```env
VITE_API_URL=https://TU-API-FASTAPI
```

y reconstruye antes de `cap sync`. La API debe estar en HTTPS y añadir el origen correspondiente a `API_CORS_ORIGINS`. En WebView nativa no se registra el service worker; en PWA sí, pero `public/sw.js` **no cachea** `/api/v1/*` para que los cambios del admin se vean siempre.

### Datos del usuario y uso sin conexión

- **Equipos y favoritos son locales por dispositivo**: en la APK se guardan con `@capacitor/preferences` (SharedPreferences nativo) y sobreviven a actualizaciones de la WebView; en navegador/PWA se usa `localStorage`. Nunca se envían a Supabase ni a Vercel.
- Los 18 datasets que usa la app se descargan de la API y se guardan en **IndexedDB**. Sin internet se usa esa última copia; el admin sigue editable cuando vuelve la conexión.
- `npm run build` copia los JSON canónicos de `Backend/data/` a `dist/datasets/` como instantánea de emergencia, así que la APK también puede arrancar **la primera vez sin red**.
- El panel de administración necesita conexión: inicia sesión contra Supabase y aplica los PATCHes al backend.

---

## 4) Internet (Vercel)

`vercel.json` despliega en un mismo proyecto el frontend Vite y la API FastAPI (Vercel Services). `/api/*` va al backend y el resto a la app, así que `VITE_API_URL=/` en producción.

1. Importa `nelsonjpr/Reloadex` en Vercel (sin cambiar build command).
2. Environment Variables: `RELOADEX_STORAGE=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `VITE_API_URL=/`, `API_CORS_ORIGINS=https://TU-DOMINIO.vercel.app`.
3. Deploy. Cada push a `main` redespliega automáticamente.
4. `GET /api/health` debe devolver `"storage": "supabase"` con los conteos.

Los cambios de contenido publicados por el admin actualizan `app_meta.content_version`; las apps abiertas lo consultan cada 60 s y al volver a primer plano. Los datasets publicados usan URLs versionadas para que Vercel y el dispositivo reutilicen su caché. Guía completa en [`Docs/DESPLIEGO_VERCEL.md`](./Docs/DESPLIEGO_VERCEL.md).

---

### Publicar cada actualización de Android y la web

Cada release debe incluir la APK completa firmada, el ZIP web incremental y `update-manifest.json`. Así los dispositivos con código Android compatible reciben los cambios web y los que tengan un código anterior reciben la APK completa.

1. Incrementa la versión web y su `versionCode` de actualización. Incrementa el código de Android cuando cambie el código nativo y conserva el identificador y certificado de firma.
2. Define en el manifiesto `nativeVersionCode` como el código Android mínimo compatible con los cambios web. Si cambian plugins, permisos o código nativo necesario, aumenta ese mínimo. Si solo cambia la web, conserva el mínimo anterior.
3. Genera el build web y la APK de release firmada. Genera el ZIP incremental acumulativo desde la base web incluida en la APK compatible más antigua. Revisa que la generación del manifiesto conserve el mínimo elegido aunque la APK publicada tenga un código mayor.
4. Incluye `apkAsset` con el nombre exacto de la APK, su tamaño y SHA-256, además del nombre y tamaño del ZIP y los hashes de los archivos web. Comprueba que la APK tenga el código anunciado para el instalador y la misma firma que las instalaciones anteriores.
5. Crea el tag de la versión y adjunta al release los tres archivos. Verifica desde GitHub que los nombres, tamaños y hashes coincidan antes de publicar. El manifiesto debe llamarse exactamente `update-manifest.json`.
6. Comprueba la ruta de actualización con un dispositivo de código inferior al mínimo y otro compatible. El primero debe recibir la APK y el segundo el paquete web. Verifica también el despliegue de `main` en Vercel.

El actualizador instalado decide usando el código nativo mínimo del manifiesto. Si una versión antigua no admite este flujo, el usuario necesitará instalar una APK compatible manualmente. La guía antigua de `Frontend/INSTRUCCIONES_RELEASE_v1.2.0.md` corresponde únicamente a aquella versión.

La versión 1.3.5 conserva el código Android 36 porque sus cambios son web y datos. El paquete web 40 funciona desde ese código; las instalaciones compatibles reciben solo el paquete web y las que necesitan pasar al código 36 reciben la APK completa. El release adjunta siempre la APK completa para instalación manual y compatibilidad con versiones antiguas.

## 5) Dónde están los datos

| Antes (repo fuente) | Ahora |
| --- | --- |
| `src/data/*.json` importados estáticamente | `Backend/data/*.json` → API `/api/v1/datasets/{name}` → `Frontend/src/api/store.js` |
| Edición = regenerar JSON y recompilar | Edición = `PATCH /api/v1/admin/*` → tablas/documentos Supabase (o `_overrides` en local) |

Los JSON siguen existiendo en `Frontend/src/data/` **solo** para que los scripts de regeneración (`npm run build:data`) funcionen; la app ya no los importa. Por eso el bundle pasó de ~8 MB a ~500 KB de JS.

---

## 6) No incluido en v1

- Subida de sprites/imágenes desde el admin (requiere Supabase Storage).
- Reordenar evoluciones, editar IDs o relaciones estructurales del juego.
- Contenido multilingual en BD (únicamente español).
- Normalización total de `learnsets` / `pokemonAreas` en tablas relacionales (se conservan como JSONB; documentado en `Docs/SCHEMA_SUPABASE.md`).
- Creación automática del proyecto Supabase (el usuario conecta su cuenta).

Detalles y decisiones: `Docs/PLAN_MIGRACION_RELOADEX.md`, `Docs/INVENTARIO_DATOS.md`, `Docs/SCHEMA_SUPABASE.md`, `Docs/DECISIONES_MIGRACION.md`.
