# Guía de Supabase + Vercel para Reloadex

Objetivo: que el panel de administración sea editable desde internet, con Supabase como base de datos y con las apps abiertas actualizándose solas cuando el admin guarda un cambio.

**Arquitectura importante:** el frontend NO habla con Supabase. Solo llama a la API FastAPI (`/api/v1/...`). La `service_role` key y la verificación del JWT viven en el backend. Por eso en el frontend solo existe `VITE_API_URL`.

---

## Paso 1 — Confirmar el proyecto Supabase

1. Entra en <https://supabase.com> y abre tu proyecto **Reloadex**.
2. En **Project Settings → API** comprueba que **Data API** está activa.
3. En **Project Settings → API** comprueba que **Grant API access to new tables** está activa (necesario para que PostgREST vea las tablas nuevas).
4. En **Authentication → Providers** deja **Email** activado.

Si ya creaste el proyecto con región Americas, no hace falta cambiar nada.

---

## Paso 2 — Ejecutar la migración SQL

1. En el menú lateral, abre **SQL Editor** → **New query**.
2. Pega **todo** el contenido de `Backend/db/migrations/001_init.sql`.
3. Pulsa **Run**. Debe terminar con `Success. No rows returned`.

Crea, entre otras: `profiles`, `pokemon`, `abilities`, `moves`, `items`, `quests`, `datasets`, `app_meta` y `audit_log`, con RLS y sus políticas. Es idempotente: puedes ejecutarla otra vez sin duplicar nada.

> `app_meta` guarda la versión del contenido. Cada edición del admin la actualiza y es lo que usa la app para recargarse sola.

---

## Paso 3 — Crear el usuario administrador (con contraseña)

1. Ve a **Authentication → Users**.
2. Pulsa **Add user** → **Create new user**.
3. Rellena:
   - **Email**: el correo con el que entrará el admin (ej. `admin@reloadex.com`).
   - **Password**: una contraseña segura (guárdala; no la compartas por chat).
   - **Auto Confirm User**: activado, para no depender del correo de confirmación.
4. Pulsa **Create user**.
5. En la lista de usuarios, copia el **UID** del usuario recién creado.
6. Vuelve a **SQL Editor** y ejecuta:

```sql
update public.profiles
set role = 'admin'
where id = 'PEGAR-AQUI-EL-UID';
```

7. Comprueba:

```sql
select id, role, display_name from public.profiles where role = 'admin';
```

Debes ver una fila con `role = admin`.

> Alternativa sin copiar el UID:
> ```sql
> update public.profiles
> set role = 'admin'
> where id = (select id from auth.users where email = 'admin@reloadex.com');
> ```

---

## Paso 4 — Copiar las claves

En **Project Settings → API**:

- **Project URL** → `SUPABASE_URL`
- **anon public** key → `SUPABASE_ANON_KEY` (pública; el backend la usa para hacer login)
- **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (**solo backend**; nunca en Vercel como `VITE_*`)

En **Project Settings → API → JWT Settings**:

- **JWT Secret** → `SUPABASE_JWT_SECRET` (para tokens HS256)

> Los proyectos nuevos de Supabase suelen usar RS256/JWKS. El backend ya incluye `PyJWT[crypto]` y verifica automáticamente contra `/.well-known/jwks.json`, así que no necesitas hacer nada extra. Si `SUPABASE_JWT_SECRET` no aparece, déjalo vacío.

---

## Paso 5 — Configurar el backend en local

```bash
cd Backend
copy .env.example .env
```

Completa `Backend/.env`:

```env
RELOADEX_STORAGE=supabase
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_JWT_SECRET=el-jwt-secret-si-existe
API_CORS_ORIGINS=http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173
```

`.env` está ignorado por Git: no se sube a GitHub ni a Vercel.

---

## Paso 6 — Cargar los datos (seed)

```bash
cd Backend
pip install -r requirements.txt
python scripts/seed_supabase.py
python scripts/seed_supabase.py --verify-only
```

El seed es idempotente y **no sobrescribe** filas que ya hayas editado desde el panel. Si quieres volver a los JSON originales, usa `python scripts/seed_supabase.py --force`.

Conteos esperados:

| Tabla | Registros |
|---|---:|
| pokemon | 1566 |
| abilities | 315 |
| moves | 866 |
| items | 821 |
| quests | 144 |
| documentos (`datasets`) | 18 |

Compruébalos también con `GET /api/health`.

---

## Paso 7 — Probar en local

```bash
# Backend
cd Backend
python -m uvicorn app.main:app --reload --port 8000

# Frontend (otra terminal)
cd Frontend
npm install
npm run dev
```

Abre <http://localhost:5173>, pulsa `/` o `Ctrl+K`, escribe **administración** y entra con el email y la contraseña del Paso 3.

`Frontend/.env.local` solo necesita:

```env
VITE_API_URL=http://localhost:8000
```

---

## Paso 8 — Publicar en Vercel

La configuración ya está en `vercel.json` (Vercel Services): un proyecto con dos servicios, `Frontend/` (Vite) y `Backend/` (FastAPI), con rewrites para que `/api/*` vaya a FastAPI y todo lo demás a la app.

1. Sube los cambios a `main` (Vercel redespliega automáticamente en cada push).
2. En Vercel → **Add New… → Project** → importa `https://github.com/nelsonjpr/Reloadex`.
3. No hace falta cambiar Build Command ni Output Directory: los toma de `vercel.json`.
4. En **Environment Variables** añade las mismas del backend:

   | Variable | Valor |
   |---|---|
   | `RELOADEX_STORAGE` | `supabase` |
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_ANON_KEY` | anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key |
   | `SUPABASE_JWT_SECRET` | JWT secret (o vacío si usas RS256) |
   | `VITE_API_URL` | `/` (mismo dominio; se usa en el build del frontend) |
   | `API_CORS_ORIGINS` | `https://TU-DOMINIO.vercel.app` (opcional; con `VITE_API_URL=/` no hay CORS) |

5. Pulsa **Deploy**.
6. Verifica:

   - `https://TU-DOMINIO.vercel.app/api/health` → `"status": "ok"`, `"storage": "supabase"` y los conteos.
   - Abre la app → paleta (`/` o `Ctrl+K`) → **administración** → login con el usuario del Paso 3.

Si usas dominio propio, añádelo también a `API_CORS_ORIGINS`.

---

## Actualizaciones automáticas

Hay dos mecanismos distintos, para dos tipos de cambio:

- **Cambios de código** (p. ej. mejoras que te sugiera): cada push a `main` provoca un redeploy de Vercel. Tarda unos minutos y aplica a todos los usuarios.
- **Cambios de contenido hechos en el admin**: al publicar se actualiza `app_meta.content_version`. Las apps abiertas consultan esa versión cada 60 segundos (y al volver a enfocar la pestaña); si cambia, recargan los datasets versionados y reconstruyen las vistas **sin recargar la página ni cerrar sesión**. Quien guarda ve el cambio al instante; los demás dispositivos lo ven al volver a la app o en el siguiente chequeo.

El service worker (`public/sw.js`) no cachea `/api/v1/*`, así que no puede servir datos viejos.

---

## Troubleshooting

- **"Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY"** → revisa las variables en Vercel o en `Backend/.env` y que `RELOADEX_STORAGE=supabase`.
- **CORS blocked** → añade el dominio exacto a `API_CORS_ORIGINS` (sin barra final). Con `VITE_API_URL=/` no debería pasar.
- **JWT verification failed** → comprueba el JWT secret; si el proyecto es RS256, confirma que la install de `PyJWT[crypto]` se hizo (está en `requirements.txt`). Cierra sesión y vuelve a entrar para refrescar el token.
- **No puedo editar como admin** → comprueba `profiles.role = 'admin'` para ese UID y vuelve a hacer login.
- **Los datos no aparecen** → ejecuta `python scripts/seed_supabase.py --verify-only` y revisa `/api/health`.

---

## Referencias

- [Esquema de la BD](./SCHEMA_SUPABASE.md)
- [Despliegue detallado en Vercel](./DESPLIEGO_VERCEL.md)
- [Decisiones de migración](./DECISIONES_MIGRACION.md)
- [Documentación de Supabase](https://supabase.com/docs)
