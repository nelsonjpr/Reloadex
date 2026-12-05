# Decisiones de migración (Fase 0)

Registro de las decisiones tomadas con el usuario antes de ejecutar el plan. **No cambian** `PLAN_MIGRACION_RELOADEX.md`; solo resuelven las preguntas abiertas de su sección 10.

| Decisión abierta | Resolución | Alcance |
| --- | --- | --- |
| Ejecución de Fase 0 | La sesión actual genera `Docs/INVENTARIO_DATOS.md` y `Docs/SCHEMA_SUPABASE.md`. No se delega en otra sesión para evitar solapamientos. | Fase 0 |
| Proyecto Supabase | Se prepara **todo localmente** (SQL, migraciones, seed, `.env.example`, documentación). El usuario creará el proyecto y conectará su cuenta después; no se crea proyecto en la nube ni se usan credenciales reales en esta sesión. | Fases 0-3 |
| Idioma del contenido editable | **Solo español** en v1, con el mayor número de campos editables que permita la paridad (nombres, descripciones y estadísticas como mínimo; se amplía según inventario). Sin editorial multilingual en v1. | Fase 0 (lista cerrada), Fase 3 |
| APK / Capacitor | **Sí se incluye** en v1. Se mueve `android/` a `Frontend/android/` y se configura `capacitor.config` contra el build web apuntando a `VITE_API_URL` HTTPS de producción. | Fase 4 |
| JSONB vs tablas normalizadas | Decisión del implementador permitida por el plan: se documentará el criterio en `Docs/SCHEMA_SUPABASE.md` según el inventario real. | Fase 0 |
| Estrategia PWA/offline | Se documentará en Fase 4 antes de tocar `public/sw.js`; en v1 se evita cachear respuestas de API con políticas agresivas. | Fase 4 |

## Decisiones de implementación (Fases 1-4)

| Tema | Resolución | Motivo |
| --- | --- | --- |
| Carga de datos en el frontend | Un `store` en memoria (`Frontend/src/api/store.js`) se hidrata por completo desde la API antes de importar `App.jsx` (`main.jsx`). Los módulos de `src/data/` siguen exportando arrays/objetos síncronos. | Mantiene la paridad: ningún componente cambió su forma de consumir datos y el splash tapa la carga. |
| Datasets derivados | Se guardan también como documentos JSONB (`pokemonIndex`, `teamData`, `moveCatalog`, `objectLocations`, etc.) y el backend aplica encima los overrides de las tablas editables. | Garantiza que una edición del admin se refleje en todas las vistas sin regenerar ficheros a mano; coste: duplicidad controlada. |
| Login admin | El backend proxea Supabase Auth (`POST /auth/login`) con la **anon key** y devuelve access + refresh token. El frontend renueva de forma proactiva (`POST /auth/refresh`) y reintenta una vez tras un 401. No se añade `@supabase/supabase-js`. | Menos dependencias y secretos en el cliente; el JWT se verifica igual en `/admin/*` y la sesión del panel no muere al caducar el access token. |
| Panel admin | Nueva vista lazy accesible desde la paleta de comandos («Administración»), con el mismo sistema visual (`glass-effect`, `pill`, `app-screen`). Cubre Pokémon, habilidades, movimientos, objetos y misiones. | El plan pide un panel admin; no existía en la app fuente, así que se reutiliza el estilo existente en vez de inventar otro. |
| Puzzles y exámenes | Nueva vista lazy (`PuzzlesView`) y dataset `puzzles` con los 7 cuestionarios reales del juego: 6 exámenes de la Universidad (20 preguntas cada uno) y el del Doctor Kaerf en Isla Flecha (8). Las preguntas y opciones se leen de `txt_exam.dll`; `buildPuzzles.mjs` solo aporta las claves de respuesta. Se enlazan con la misión y/o la sección de guía que ya las documenta. | El usuario quería los puzzles reales sin duplicar información ni inventar datos; el catálogo se regenera desde el propio juego y reutiliza los enlaces existentes. |
| Versión | Se sincroniza a **1.1.6** (`package.json`, `appInfo.js`, `sw.js`) para igualar el estado actual del repo fuente. | El estado de trabajo fuente es la fuente de verdad, no el commit anterior. |
| Service worker | Mantiene el `sw.js` original sin entradas de API; no se cachean respuestas `/api/v1/*`. | Evita que el admin vea datos obsoletos tras guardar. |

Regla recordatorio: paridad visual y funcional primero; no se inventa UI nueva.
