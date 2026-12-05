# SCHEMA_SUPABASE.md — Fase 0 (migración Reloadex)

> Estado: **diseño listo para ejecutar**, pendiente de que el usuario cree el proyecto y pegue las claves (decisión registrada en `DECISIONES_MIGRACION.md`).
> SQL ejecutable: `Backend/db/migrations/001_init.sql`. Semilla: `Backend/scripts/seed_supabase.py` (Fase 2).
> Idioma del contenido editable: **solo español** (decisión del usuario).

---

## 1. Criterio de diseño (trade-off documentado)

El plan permite **JSONB para acelerar la migración inicial** y normalizar después (sección 10.2). Se aplica así:

1. **Entidades con edición frecuente** (`pokemon`, `abilities`, `moves`, `items`, `quests`) → tablas con columnas editables **+ columna `raw jsonb`** que conserva el registro original generado desde el juego. La API devuelve `{...raw, ...overrides}` para que la UI vea **exactamente la misma forma** que hoy. Ventaja: paridad garantizada y auditoría/procedencia; coste: duplicidad controlada de datos.
2. **Documentos grandes y estructurales** (`learnsets`, `guide`, `faces`, `formGroups`, `legendaries`, `itemGifts`, `pokemonAreas`, `provenance`) → un documento JSONB por nombre en `datasets`. Ventaja: migración rápida sin reescribir 1,3-1,7 MB de estructuras anidadas; coste: las consultas parciales se hacen en el backend, no en SQL (aceptable en v1; se normalizará si el mantenimiento lo exige).
3. **Derivados** (`pokemonIndex`, `teamData`, `moveCatalog`, `objectLocations`) → se almacenan como documentos **y además el backend aplica encima los overrides** de `pokemon`, `moves` e `items` antes de servirlos (`Backend/app/services/overlays.py`). Así un cambio del admin se refleja en todas las vistas sin regenerar JSON a mano (arregla la incidencia P1 del inventario). `allItems` y `abilityNames.es` se derivan en el frontend a partir de esos documentos.
4. **IDs estables**: se conservan los IDs numéricos actuales (1..N, megas 100000+/150000+/200000+, región Star 2001+) y los IDs de texto (`DT1`, `MT31`, `Q001`). No se renombran.
5. **Auditoría**: `created_at`, `updated_at`, `updated_by` en todas las entidades editables; `audit_log` opcional para v2.

---

## 2. Tablas

### 2.1 `profiles` (admin con contraseña)

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | uuid PK → `auth.users(id)` | `auth.uid()` |
| `role` | text | `user` \| `admin`, default `user` |
| `display_name` | text | opcional |
| `created_at`, `updated_at` | timestamptz | automáticas |

Trigger `on_auth_user_created` crea el perfil con rol `user`. Para dar admin: `update public.profiles set role='admin' where id = (select id from auth.users where email='...');` (el usuario se crea en Supabase Auth con email+password). El backend valida el JWT de Supabase y comprueba el rol; RLS refuerza lo mismo en BD.

### 2.2 `pokemon` (1566 filas)

Columnas editables (lista **cerrada v1**, español):

| Campo API (forma actual) | Columna | Tipo | Validación |
| --- | --- | --- | --- |
| `displayName` | `display_name` | text | 1-120 chars |
| `name` | `name` | text | 1-120 chars |
| `description` | `description` | text | ≤ 4000 chars |
| `species` | `species` | text | ≤ 120 chars |
| `height` | `height` | numeric(10,3) | ≥ 0 |
| `weight` | `weight` | numeric(10,3) | ≥ 0 |
| `types` | `types` | text[] | ≤ 2, valores del catálogo de 18 tipos |
| `stats.hp` … `stats.speed` | `hp`, `attack`, `defense`, `sp_attack`, `sp_defense`, `speed` | smallint | 0-999 |
| `abilities` | `abilities` | jsonb | array de `{id,key,name,hidden}` |
| `formLabel`, `formName` | `form_label`, `form_name` | text | ≤ 120 chars |
| pestaña Área (zonas, intercambios y notas) | `area` | jsonb | `{wild[], trades[], notes[]}`; se aplica sobre la entrada `pokemonAreas.ids[clave]` |
| notas de captura (compatibilidad) | `area_notes` | jsonb | array de texto |

Columnas **de solo lectura** en v1 (se sirven desde `raw` o columnas internas): `id`, `form`, `baseForm`, `prevEvolution`, `evolutions[]`, `evolutionKnown`, `sprite` (paths), `generation`, `region`, `variants`, `megaEvolutions`, `nameSource`, `statsSource`, `typesSource`, `source`.
**Fuera de v1**: reordenar evoluciones, subir sprites (requiere Storage), editar IDs.

`raw jsonb not null`: registro exacto de `reloadex.json`. `source_fields jsonb`: procedencia por campo (`nameSource`, `statsSource`, `typesSource`).

### 2.3 `abilities` (315), `moves` (866), `items` (821), `quests` (144)

| Tabla | Editables v1 | Solo lectura |
| --- | --- | --- |
| `abilities` | `name`, `description`, `sort_es` | `id`, `key`, `raw` |
| `moves` | `name`, `description`, `power`, `accuracy`, `pp_cost`, `category_key`, `item_id`, `tutor_index` | `id` (`DT1`…), `internal_id`, `type`, `raw` |
| `items` | `name`, `category` | `id`, `locations` (JSONB derivado), `raw` |
| `quests` | `title`, `description`, `objectives` (jsonb), `resolution`, `group_label` | `id` (`Q001`…), `game_id`, `group_key`, `raw` |

Nota: `moves.type` y `pokemon.types` se dejan fuera de la edición avanzada para no romper el `typeChart` ni los iconos; si se decide incluirlos, la validación ya existe (catálogo de 18 tipos). `itemGifts[].quote` se edita dentro del documento `item_gifts`.

### 2.4 `datasets` (documentos JSONB)

`name text PK`, `document jsonb not null`, `description text`, `version text`, `created_at`, `updated_at`.

Nombres sembrados (18): `reloadex`, `pokemonIndex`, `teamData`, `abilities`, `legendaries`, `moveCatalog`, `movePp`, `learnsets`, `objectLocations`, `itemGifts`, `pokemonAreas`, `quests`, `puzzles`, `guide`, `faces`, `formGroups`, `equippableItems`, `provenance`. La app descarga 17 (todos salvo `provenance`, que es solo de auditoría y no se consume en el cliente).
Edición v1 sobre estos documentos: `pokemon_areas.notes[]`, `item_gifts.gifts[].quote`, bloques de texto de `guide` (endpoint acotado, Fase 3 avanzada). El resto se considera derivado del juego.

### 2.5 `app_meta`

`key text PK`, `value jsonb`, `updated_at`. Claves previstas: `content_version`, `release_notes`, `provenance`.

### 2.6 `audit_log` (opcional v2, creada vacía)

`id bigint generated always as identity`, `table_name text`, `row_id text`, `action text`, `changed_by uuid`, `changed_at timestamptz`, `diff jsonb`. Solo service role escribe.

---

## 3. RLS y seguridad

- Todas las tablas de contenido tienen **RLS activo**.
- Política `public read`: `for select using (true)` para anon/authenticated.
- Política `admin write`: `for all using (exists (select 1 from profiles where id = auth.uid() and role = 'admin')) with check (...)`.
- `profiles`: el usuario ve su propio perfil; los admin ven todos; nadie puede auto-asignarse rol (no hay política de update de `role` al cliente).
- `audit_log`: sin políticas de cliente; solo service role (bypass RLS).
- El frontend solo guarda `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` para login; **la service role key vive únicamente en el backend** (`.env` no versionado).
- Backend: Pydantic estricto en todo `PATCH`; CORS restringido por `API_CORS_ORIGINS`.

---

## 4. Mapa API ↔ BD (contratos v1)

Base `/api/v1`. Lectura pública:

| Endpoint | Origen |
| --- | --- |
| `GET /health` | — |
| `POST /auth/login` | Supabase Auth (anon key en backend); devuelve access y refresh token. En local, `DEV_ADMIN_*` |
| `POST /auth/refresh` | Supabase Auth (`grant_type=refresh_token`, anon key en backend); en local, devuelve `DEV_ADMIN_TOKEN` |
| `GET /datasets/{name}` | tabla o documento (`reloadex`, `pokemonIndex`, `teamData`, `abilities`, `moveCatalog`, `objectLocations`, `quests`, `learnsets`, `guide`, …) |
| `GET /pokemon` / `GET /pokemon/{id}` | `pokemon` (merge `raw` + overrides) |
| `GET /pokemon/{id}/areas` | `datasets['pokemon_areas'].document['ids'][id]` |
| `GET /moves`, `/moves/{id}`, `/learnsets?pokemon_id=` | `moves`, `datasets['learnsets']` |

Admin (Bearer JWT Supabase + rol admin):

| Endpoint | Acción |
| --- | --- |
| `GET /admin/me` | valida token y devuelve `{id, role}` |
| `PATCH /admin/pokemon/{id}` | campos de la lista cerrada 2.2 |
| `PATCH /admin/abilities/{id}`, `/admin/moves/{id}`, `/admin/items/{id}`, `/admin/quests/{id}` | campos de 2.3 |
| `PATCH /admin/datasets/{name}` | documentos JSONB permitidos (validación de forma) |

Errores: `401` sin JWT, `403` sin rol admin, `404` inexistente, `422` validación Pydantic, cuerpo `{"detail": "..."}`.

---

## 5. Modo local sin Supabase (necesario hasta que el usuario conecte su cuenta)

El backend tiene **dos adaptadores con la misma interfaz**:

| Adaptador | Cuándo | Almacenamiento |
| --- | --- | --- |
| `supabase` | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` configurados | PostgREST/HTTP a Supabase, RLS + JWT |
| `local` (default) | sin credenciales | `Backend/data/*.json` (copia exacta de los dataset del repo fuente) |

En modo local los `PATCH` admin escriben en esos JSON (sobrescribiendo el campo editable); es **solo desarrollo**. En producción se exige modo `supabase`: `app.main` falla arriba si faltan variables cuando `RELOADEX_STORAGE=supabase`. El seed de Supabase se genera desde los mismos JSON con `Backend/scripts/seed_supabase.py`.

---

## 6. Verificación de semilla (Fase 2)

Conteos esperados (del repo fuente): Pokémon **1566**, habilidades **315**, movimientos **866**, objetos **821**, misiones **144**, caras **372**, regiones de guía **10** / capítulos **77**, zonas de captura **201**, gritos **1381**. La comprobación se hace con `GET /api/v1/health` (incluye `counts`) y comparando con `reloadex.provenance.json`.

---

## 7. Checklist Fase 0

- [x] Modelo de datos alto nivel → detalle en este archivo
- [x] Lista cerrada de campos editables (español, máxima cantidad con paridad)
- [x] Decisión JSONB vs normalizado documentada (sección 1)
- [x] SQL de migración y RLS en `Backend/db/migrations/001_init.sql`
- [ ] Proyecto Supabase creado por el usuario; ejecutar SQL y seed en Fase 2
