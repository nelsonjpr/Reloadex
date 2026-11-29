# Plan de migración: Reloadex (nuevo proyecto, escalable) — para otra sesión

> **Destino (carpeta ya creada):** `D:\Trabajo\Juegos\Reloadex\`  
> - `D:\Trabajo\Juegos\Reloadex\Frontend\`  
> - `D:\Trabajo\Juegos\Reloadex\Backend\`  
> - `D:\Trabajo\Juegos\Reloadex\Docs\` (este archivo)
> 
> **Objetivo del proyecto nuevo:** réplica **idéntica** en diseño, UX y comportamiento al Reloadex actual (este repo: `D:\Trabajo\Reloadex\`), pero con arquitectura escalable: **Frontend React + Vite**, **Backend Python (FastAPI)**, **Base de datos en la nube: Supabase (PostgreSQL)**, con posibilidad de **usuario admin (contraseña protegida)** que pueda editar contenido (descripciones, nombres, estadísticas y lo que se defina) desde la web y que la app (web + APK via Capacitor, si se mantiene) consuma esos datos.
>
> **Regla de oro:** la primera versión “migrada” debe verse y funcionar **igual** que hoy (mismas vistas, mismos textos por defecto, mismos sprites/assets, misma navegación). Los cambios de arquitectura van en paralelo, sin romper la paridad visual hasta cerrar paridad funcional.

---

## 1) Contexto del proyecto ACTUAL (fuente de verdad)

- **Repo fuente:** `D:\Trabajo\Reloadex\` (rama principal usada en trabajo reciente: `main`).
- **Stack actual:** Vite + React 18, Tailwind, Framer Motion, React Router, Lucide, i18next (configurado), PWA/service worker (`public/sw.js`), Capacitor para Android (`android/`), updater web delta (manifiestos en GitHub Releases), datos **estáticos** en `src/data/*.js` y `src/data/*.json`, sprites/atlas en `public/sprites/`, etc.
- **Datos relevantes hoy (no exhaustivo, pero clave):**
  - `src/data/pokemon.js`, `src/data/pokemonData.js`, `src/data/pokemonAreas.js`/`.json`, `src/data/moveCatalog.js`/`.json`, `src/data/learnsets.js`/`.json`, `src/data/typeChart.js`, `src/data/abilities*`, `src/data/items*`, `src/data/routes.json`, `src/data/evolutionItems.js`, `src/data/natures.js`, `src/data/tmMapping.js`, etc.
  - Versionado web/SW/app en `package.json`, `src/data/appInfo.js`, `public/sw.js`, `android/app/build.gradle`.
- **Comportamiento importante:** todo se compila en build; no hay API. “Editar en la web” hoy no persiste fuera del repo a menos que se reconstruya/publica.

**La sesión que ejecute la migración debe:** clonar mentalmente la UI y flujos leyendo el repo fuente; **no inventar** pantallas distintas a menos que se indique explícitamente.

---

## 2) Objetivo del NUEVO proyecto (Reloadex en `D:\Trabajo\Juegos\Reloadex`)

### 2.1 Stack obligatorio
- **Frontend:** React + Vite (TypeScript opcional si se acuerda, pero **preferible empezar JS/JSX coherente con rapidez**; si se usa TS, documentar en README). UI/Tailwind/animaciones: mantener librerías equivalentes a las actuales donde tenga sentido (`tailwindcss`, `framer-motion`, `lucide-react`, `react-router-dom`, etc.).
- **Backend:** **Python + FastAPI** (API REST JSON). Recomendado: `uvicorn`, `pydantic` v2, estructura por módulos (`routers`, `services`, `schemas`, `core`).
- **Base de datos:** **Supabase** (PostgreSQL en la nube). Acceso desde FastAPI preferentemente con **cliente PostgREST** vía `supabase-py` o **SQL directo** con `asyncpg`/SQLAlchemy según decisión del implementador; **documentar** la elección. Autenticación/admin: **Supabase Auth** (email+contraseña) como base recomendada para “usuario admin protegido”, con políticas RLS y/o verificación de rol en backend.
- **Hosting sugerido (no obligatorio en fase 1):** Frontend (Vercel/Netlify/Cloudflare Pages), Backend (Railway/Render/Fly.io/VPS), BD ya en Supabase.

### 2.2 Paridad funcional mínima (Fase 1 = “igual que ahora”)
Replicar todas las vistas/rutas y flujos que existan hoy (ejemplos a verificar en código fuente; la lista final la cierra la sesión de migración):
- Listado Pokédex, ficha/detalle de Pokémon (incluye áreas/dónde capturar si ya existe: `GuiaView`/áreas, `pokemonAreas`), comparador, movimientos, rutas, legendaries/mitics si existen, herramientas (calculadoras) si existen, ajustes/idioma si existen, splash/branding, PWA comportamiento básico equivalente.
- Carga de datos: **ya no desde imports estáticos masivos** como fuente única editable; la fuente de verdad pasa a **API + Supabase** (con cache en cliente para UX).
- **Assets estáticos** (imágenes, sprites, atlas, sonidos si los hay): pueden seguir servidos como archivos estáticos del frontend/CDN en fase 1 (migrarlos a storage después es opcional). Lo crítico son los **datos** (textos, stats, relaciones) en BD.

### 2.3 Escalabilidad y admin
- Modelo de datos en PostgreSQL normalizado o semi-normalizado según convenga, **versionable** y con campos de auditoría básicos (`created_at`, `updated_at`, `updated_by` opcional).
- **Rol admin:** usuario con contraseña (Supabase Auth) y flag/rol (tabla `profiles` o `user_roles`) que permita acceder a endpoints `PATCH/PUT/POST/DELETE` de contenido.
- Panel **Admin** en Frontend (ruta protegida, ej. `/admin` o sección en ajustes) para editar al menos: **nombre mostrado**, **descripciones/flavor/entradas**, **estadísticas base** (`hp, atk, def, spa, spd, spe` u equivalentes usados hoy), y **campos clave editables** definidos en backlog (tipos, habilidades texto, etc., según viabilidad faseada). **No** mezclar todo el editor de sprites en v1 salvo que se especifique.
- Cambios guardados en Supabase se reflejan al refrescar o revalidar datos en la app (y en web inmediata; en APK, misma app web/carga desde API según configuración).

---

## 3) Estructura de carpetas objetivo (dentro de `D:\Trabajo\Juegos\Reloadex`)

```
Reloadex/
├── Docs/
│   └── PLAN_MIGRACION_RELOADEX.md   (este archivo)
├── Frontend/                         # React + Vite (nuevo proyecto o copia adaptada)
│   ├── package.json
│   ├── vite.config.*
│   ├── index.html
│   ├── src/
│   │   ├── api/                      # cliente HTTP (fetch/axios), hooks de datos
│   │   ├── components/
│   │   ├── pages/ o vistas según convención actual
│   │   ├── data/                     # SOLO fallbacks/cache tipados o tipos; ya no “verdad” editable
│   │   ├── utils/
│   │   └── ...
│   └── public/                       # assets estáticos (copiar desde repo fuente)
├── Backend/
│   ├── pyproject.toml o requirements.txt
│   ├── .env.example
│   ├── app/
│   │   ├── main.py                   # FastAPI app, CORS, routers
│   │   ├── core/                     # config (pydantic-settings), seguridad
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── routers/          # pokemon, moves, admin, auth helpers…
│   │   │       └── deps.py           # get_current_user, require_admin
│   │   ├── schemas/                  # Pydantic request/response
│   │   ├── services/                 # lógica de negocio / acceso a Supabase
│   │   └── db/                       # cliente Supabase, migraciones SQL opcionales
│   └── tests/ (opcional fase 1)
└── README.md (raíz del monorepo o por carpeta)
```

**Nota:** en fase 1 se puede hacer monorepo simple (estas tres carpetas). No es obligatorio usar pnpm workspaces si complica; priorizar claridad.

---

## 4) Fases de trabajo (checklist para la sesión ejecutora)

### Fase 0 — Preparación (sin romper nada)
- [ ] Leer `D:\Trabajo\Reloadex\` completo (rutas, componentes, `src/data/*`, scripts de build/atlas/áreas) y documentar en `Docs/INVENTARIO_DATOS.md` (generar en la migración) una tabla: archivo/dataset → uso en UI.
- [ ] Definir **lista cerrada de campos editables por admin v1** (mínimo recomendado): `pokemon`: `name_display` (o override), `description/flavor` por idioma si aplica, `base_stats` (hp,atk,def,spa,spd,spe), y opcionalmente `types` si se asume consistencia; **dejar fuera** reordenar evoluciones complejas salvo que se diseñe bien.
- [ ] Crear proyecto Supabase (cloud) y anotar: URL, anon key, service role key (**solo backend**). Configurar Auth (email/password). Crear tabla mínima `profiles` o usar `auth.users` + tabla `app_admins` (user_id, role). Definir política: solo usuarios con rol admin pueden escribir en tablas de contenido.
- [ ] `.env.example` en Backend y en Frontend (variables públicas `VITE_*` para URL API y keys públicas de Supabase si se usa Auth directo en frontend; **nunca** service role en frontend).

### Fase 1 — Esqueleto (paridad visual vacía de datos reales API)
- [ ] Inicializar `Frontend/` con Vite + React (copiar configuración razonable del repo actual: Tailwind, alias, etc.). Copiar `public/` assets necesarios (sprites, imágenes UI) desde `D:\Trabajo\Reloadex\public`.
- [ ] Copiar componentes/páginas del repo actual y **sustituir fuentes de datos** progresivamente por llamadas a API (empezar por una entidad, ej. lista de Pokémon) manteniendo el mismo render.
- [ ] Inicializar `Backend/` FastAPI con healthcheck `GET /api/health`, CORS para orígenes de desarrollo y producción.
- [ ] Conectar Backend a Supabase (lectura). Definir primero **schema SQL** en Supabase (ver sección 5) y scripts SQL en `Backend/db/migrations/` o documentación en `Docs/SCHEMA_SUPABASE.md`.

### Fase 2 — Migración de datos (semilla desde repo actual)
- [ ] Exportar/transformar datos estáticos del repo fuente a inserts/seed (script Python en Backend o notebook): Pokémon, tipos, stats base, descripciones, movimientos (catálogo + learnsets resumen según cómo se modele), áreas, rutas — **priorizar lo que la UI muestra hoy**.
- [ ] Ejecutar seed en Supabase (entorno de desarrollo). Verificar conteos (nº Pokémon, etc.) contra el repo fuente.
- [ ] Frontend lee todo desde API (con fallback controlado solo si se desea durante desarrollo, no en producción final de esta fase).

### Fase 3 — Admin (MVP)
- [ ] Backend: endpoints protegidos (ej. `GET /api/admin/me`, `PATCH /api/admin/pokemon/{id}`) que validen JWT de Supabase y rol admin.
- [ ] Frontend: login admin (formulario) usando Supabase Auth (o flujo acordado), guardar sesión, UI de edición para campos v1. Validaciones básicas (rangos de stats, longitudes de texto).
- [ ] Registrar `updated_at` (y opcional `updated_by`). Probar edición → recarga en otra pestaña/incógnito ve cambios.

### Fase 4 — Paridad y pulido
- [ ] Comparar pantalla por pantalla con `D:\Trabajo\Reloadex\` (checklist visual). Ajustar estilos, textos fijos, i18n si aplica.
- [ ] PWA/service worker: decidir estrategia (API dinámica = no cachear JSON sensible con política agresiva; documentar). Mantener iconos/splash.
- [ ] Capacitor (si se incluye APK desde el nuevo Frontend): configurar `capacitor.config` apuntando a build web o a URL remota según estrategia (recomendado para admin+API: build web que apunta a `VITE_API_URL` de producción). Documentar build APK.

### Fase 5 — Entrega
- [ ] `README.md` raíz: cómo correr Frontend, Backend, variables de entorno, seed, despliegue.
- [ ] Lista de **no incluidos en v1** (si hubo recortes) para iteración siguiente.

---

## 5) Modelo de datos (alto nivel — a detallar en `Docs/SCHEMA_SUPABASE.md`)

Diseñar en PostgreSQL (Supabase). Sugerencia inicial (ajustar al esquema real del repo fuente):

- **`pokemon_species` / `pokemon_forms`** (o tabla única si el modelo actual es plano): `id` (num o slug estable), `national_dex`/`internal_id`, `name_key` o nombres por locale, `types` (array o tabla puente), `base_stats` (hp, attack, defense, sp_attack, sp_defense, speed), `height`, `weight`, `abilities` (refs o JSON controlado), `sprite_ref` (ruta/clave en assets), `shiny_ref`, etc., campos de solo lectura derivados donde convenga.
- **`pokemon_descriptions`**: `pokemon_id`, `lang`, `flavor_text`, `source` (opcional).
- **`moves`**, **`learnsets`**: según estructura actual (`moveCatalog`, `learnsets.json`). Puede ser JSONB para acelerar migración inicial y normalizar después; **documentar trade-offs**.
- **`areas` / `pokemon_encounters`**: si existe `pokemonAreas`, tabla `encounter_locations` o JSONB indexado; priorizar consultas usadas en UI (`GuiaView`, detalle).
- **`app_meta`**: versión de contenido, etc. (opcional).
- **Auth/admin:** `profiles` (id = auth.uid(), role enum/text: `user` | `admin`). RLS: lectura pública para datos de juego si se desea; escritura solo `role = 'admin'` (o service role solo en backend).

**Importante:** mantener **IDs estables** compatibles con lo que hoy espera el frontend (ej. `id` numérico 1..N como en `pokemonData`) para minimizar cambios en componentes.

---

## 6) API (FastAPI) — contratos sugeridos (v1)

Base: `/api/v1` (o `/api` si se prefiere simple). Todos JSON.

- **Públicos (lectura):**
  - `GET /health`
  - `GET /pokemon` — lista resumida (paginación opcional `?page=&limit=`; en v1 puede ser sin paginar si el dataset es del tamaño actual y se valida rendimiento).
  - `GET /pokemon/{id_or_slug}` — detalle completo para ficha.
  - `GET /pokemon/{id}/areas` o incluir en detalle (según diseño actual).
  - `GET /moves`, `GET /moves/{id}`, `GET /learnsets?pokemon_id=...` (o rutas equivalentes a las funciones actuales).
  - `GET /routes`, `GET /types` (catálogos estáticos que sigan estáticos o desde BD).
  - Endpoints de assets: **no** duplicar archivos en API si ya están en `public/`; el frontend usa URLs relativas como hoy.

- **Admin (requiere Bearer JWT Supabase + rol admin):**
  - `GET /admin/me` — valida y devuelve rol.
  - `PATCH /admin/pokemon/{id}` — body parcial: `name_display?`, `stats? {hp,...}`, `descriptions? [{lang, text}]`, etc. (definir schema Pydantic estricto).
  - `PATCH /admin/moves/{id}` (fase 2 del admin, opcional) — solo si se prioriza.
  - Logs mínimos de cambios (tabla `audit_log` opcional v2).

**Errores:** usar códigos HTTP correctos (401/403/404/422/500) y cuerpo `{ "detail": "..." }` o estructura consistente.

---

## 7) Frontend — reglas de implementación

- **Cliente API:** módulo central `src/api/client.ts` (o `.js`) con base URL desde `import.meta.env.VITE_API_URL`. Manejo de errores y loading states equivalentes a la UX actual.
- **Estado/caché:** para paridad rápida se puede usar `useEffect` + estado local como hoy; opcionalmente React Query/TanStack Query después. Documentar.
- **Auth admin:** integrar Supabase JS client en frontend solo para **login y obtener access token**; enviar `Authorization: Bearer <token>` al Backend. No guardar service role.
- **Rutas:** mantener rutas existentes (ej. `/`, `/pokemon/:id`, `/moves`, `/routes`, etc.) para no romper enlaces/UX.
- **i18n:** si existe `i18next`, conservar; las traducciones de UI pueden seguir en frontend; **contenido de juego editable** puede guardarse por `lang` en BD según diseño.
- **Build/Capacitor:** si se mantiene APK, el proyecto Capacitor puede vivir en `Frontend/` (carpeta `android/` dentro) o en raíz del nuevo repo; **recomendado** mover `android/` a `Frontend/android` al crear el proyecto y ajustar `capacitor.config`. La URL de producción del API debe ser HTTPS fija.

---

## 8) Seguridad (obligatorio)

- Backend **nunca** expone Supabase service role al cliente. Service role solo en servidor para operaciones privilegiadas si hace falta (bypass RLS controlado) — preferir RLS + políticas cuando sea posible.
- Validar todo input en Pydantic; sanitizar textos largos.
- CORS restringido a dominios del frontend en producción.
- Rate limiting básico en endpoints admin (fase 2 recomendable).
- Contraseñas gestionadas por Supabase Auth (no almacenar hashes propios en v1 salvo necesidad).

---

## 9) Qué copiar tal cual desde `D:\Trabajo\Reloadex` (checklist)

- [ ] `public/` completo (o subconjunto verificado): sprites, `atlas-*`, logos, iconos PWA, sonidos, etc.
- [ ] Estilos globales (`index.css`, Tailwind config) y tema visual.
- [ ] Componentes y páginas (estructura de carpetas equivalente).
- [ ] Lógica de utilidades de sprites/atlas/formatos **si** siguen leyendo del mismo esquema de archivos; si el backend pasa URLs, adaptar gradualmente.
- [ ] **No copiar** `node_modules`, `dist`, `.git` interno como base salvo decisión consciente; crear proyecto limpio e ir trayendo archivos.
- [ ] **No copiar** secretos ni `.env` reales.

---

## 10) Riesgos y decisiones abiertas (resolver al inicio de la migración)

1. **Tamaño del dataset y rendimiento:** cargar toda la Pokédex en una respuesta puede ser pesado; medir y si hace falta paginar o endpoints por lotes.
2. **JSONB vs tablas normalizadas** para `learnsets`/movimientos complejos: acelerar v1 con JSONB, normalizar después si duele el mantenimiento.
3. **Estrategia offline/PWA:** con API remota, definir qué se cachea (stale-while-revalidate) sin romper datos admin frescos.
4. **Multilenguaje:** ¿contenido editable por idioma en BD desde día 1 o solo `es` luego?
5. **Sprites/imágenes subidas por admin:** **fuera de v1** salvo decisión explícita (requiere Supabase Storage + validación + tamaño); en v1 solo editar metadatos/textos/stats.

---

## 11) Comandos de referencia (plantilla — ajustar al crear proyectos)

### Backend (ejemplo)
```bash
cd D:\Trabajo\Juegos\Reloadex\Backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install fastapi uvicorn[standard] pydantic-settings supabase python-jose[cryptography] httpx
uvicorn app.main:app --reload --port 8000
```

### Frontend (ejemplo)
```bash
cd D:\Trabajo\Juegos\Reloadex\Frontend
npm create vite@latest . -- --template react
npm install
npm run dev
```

---

## 12) Definición de “hecho” (DoD) para la migración v1

- Frontend en `Frontend/` arranca y muestra las mismas pantallas principales que el repo actual, con datos desde FastAPI+Supabase.
- Backend en `Backend/` expone API documentada (OpenAPI `/docs`) para lectura + endpoints admin v1.
- Supabase contiene datos sembrados equivalentes al estado actual relevante.
- Existe al menos un usuario admin que puede iniciar sesión y editar **stats y descripciones/nombres editables** definidos en Fase 0, con persistencia en BD.
- Documentación mínima: `Docs/SCHEMA_SUPABASE.md`, `Docs/INVENTARIO_DATOS.md`, `README.md` raíz o por carpeta.

---

## 13) Mensaje sugerido para pegar a la “otra sesión” (copiar tal cual)

> Quiero migrar el proyecto **Reloadex** (fuente: `D:\Trabajo\Reloadex\`) a un nuevo monorepo en `D:\Trabajo\Juegos\Reloadex\` con carpetas `Frontend/`, `Backend/`, `Docs/`. Sigue **exactamente** el plan en `D:\Trabajo\Juegos\Reloadex\Docs\PLAN_MIGRACION_RELOADEX.md`. Stack: **React+Vite** (Frontend), **Python FastAPI** (Backend), **Supabase Postgres** (BD en la nube). Objetivo: diseño y funcionalidad **idénticos** a los actuales, con backend+BD para escalar y un **admin con contraseña** (Supabase Auth + rol) que edite descripciones, nombres y estadísticas (y lo definido en el plan). No inventes UI nueva; prioriza paridad. Empieza por Fase 0 (inventario de datos y schema) y ve por fases. Si algo no está claro, pregúntame antes de cambiar el plan.

---

*Fin del plan. Actualizar este archivo si durante la migración se toman decisiones que lo cambien.*