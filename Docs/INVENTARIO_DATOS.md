# INVENTARIO_DATOS.md — Fase 0 (migración Reloadex)

> Fuente analizada: `D:\Trabajo\Reloadex\` en su **estado de trabajo actual** (hay cambios sin confirmar: `App.jsx`, `data/pokemon.js`, `utils/dataLoader.js`, `utils/pokemonLoader.js`, `components/GuiaView.jsx`, etc.). La migración copia el estado de trabajo, **no** el último commit (`0a10e76`).
> Destino: `D:\Trabajo\Juegos\Reloadex\Frontend\`, `Backend\`, `Docs\`.
> Regla: paridad visual/funcional; la UI se copia, no se rediseña.

---

## 1. Mapa de vistas (fuente de verdad para la paridad)

La app **no usa React Router**: `src/App.jsx` mantiene una pila de navegación en memoria (`VIEWS`, `entries`, `pushEntry`, `handleSystemBack`) y un puente nativo `window.__reloadexOnAndroidBack`. Se conserva ese mecanismo; no se introducen rutas nuevas salvo el acceso al admin (Fase 3).

| Vista | Componente | Datos que consume |
| --- | --- | --- |
| `home` | `Home.jsx` | `appInfo` (versión), `updater`, assets splash/logo |
| `pokedex` | `Pokedex.jsx` | `pokemonIndex` vía `loadPokemonIndex()` → `dataLoader` (**fetch `/data/pokemonIndex.json`**); filtros `TypeFilter`/`GenerationFilter`; sprites/gritos; favoritos en `localStorage` |
| ficha Pokémon (overlay) | `PokemonDetail.jsx` | `pokemon.js`, `abilityNames.es`, `abilities.js`, `typeChart`, `EvolutionTree` (`formGroups.json`), `pokemonAreas.js`, sprites/gritos |
| panel de movimientos de la ficha | `PokemonMovesPanel.jsx` | `learnsets.js` (`getLearnset`, `moveName`, `moveDescription`, …) |
| `team` | `TeamBuilder.jsx` | `teamData.js`, `allItems.js`, `pokemonStats.js`, `teamStorage.js` (`localStorage`) |
| `moves` + ficha movimiento | `MovesView.jsx`, `MoveDetail.jsx` | `moveCatalog.js`, `movePp.json`, `learnsets.js` |
| `abilities` | `AbilitiesView.jsx` | `abilities.js`, `abilityNames.es.js` |
| `guia` | `GuiaView.jsx` | `loadData('guide')` → **fetch `/data/guide.json`**; 10 regiones, 25 partes, 77 capítulos |
| `legendaries` | `LegendariesView.jsx` | `legendaries.js`, sprites |
| `objetos` | `ObjectLocationsView.jsx` | `objectLocations.js`, `itemGifts.js` |
| `misiones` | `QuestsView.jsx` | `quests.js`, `GUIDE_CROSSWALK` |
| `caras` | `CarasView.jsx` | `faces.js`, `/caras/*` |
| `comparador` | `ComparatorView.jsx` | `pokemonIndex.js`, sprites, `pokemonStats.js` |
| `typechart` | `TypeChartView.jsx` | `typeChart.js`, sprites |
| `tops` | `TopsView.jsx` | `pokemonIndex.js`, `pokemonStats.js`, sprites |
| paleta de comandos | `CommandPalette.jsx` | `COMMANDS` de `App.jsx` (Ctrl/Cmd+K o `/`) |
| actualizaciones | `UpdateButton.jsx` | `updater.js` (GitHub Releases), `appInfo` |

Componentes **huérfanos** (no montados; se conservan pero no se migran como flujo activo): `PokemonCard.jsx`, `StoryView.jsx`, `PokemonDataGenerator.jsx`, `App.original.backup.jsx`, `utils/generatePokemonData.js`.

No hay vistas de admin, ajustes ni selector de idioma en el original.

---

## 2. Tabla dataset → uso en UI (`src/data/`)

Tamaños aproximados según sistema de archivos. «API» = se servirá desde FastAPI+Supabase/JSON local en el proyecto nuevo.

| Archivo | Tamaño | Forma / registros | Uso real en UI | Se mueve a API |
| --- | --- | --- | --- | --- |
| `reloadex.json` | 2,50 MB | 1561 Pokémon: `id, name, displayName, types, stats{hp,attack,defense,spAttack,spDefense,speed}, abilities[{id,key,name,hidden}], species, height, weight, description, generation, region, form, baseForm, formLabel, formName, prevEvolution, evolutions[], sprite{...}, variants, megaEvolutions`, flags `nameSource/statsSource/typesSource` | `pokemon.js` → `PokemonDetail`; base del índice | **Sí** (tabla `pokemon`) |
| `pokemonIndex.json` | 678 KB | 1561 resúmenes con `displayName, form, types, generation, region, stats, evolutions, sprite` | `Pokedex` (fetch), `ComparatorView`, `TopsView`, `EvolutionTree` | **Sí** (vista sobre `pokemon`) |
| `teamData.json` | 434 KB | `{version, source, count, pokemon[1561]}` | `TeamBuilder` vía `teamData.js` | **Sí** (vista sobre `pokemon`) |
| `gameBaseStats.json` | 130 KB | `{version, stats, fallbacks}` | Solo generación; no se importa en UI | No (heredado, se documenta) |
| `abilities.js` | 60 KB | 314 habilidades `{id,key,name,description,sortEs,sortEn}` | `AbilitiesView`, `PokemonDetail`, `getPokemonByAbility` | **Sí** (tabla `abilities`) |
| `abilityNames.es.js` | 25,5 KB | `ABILITY_NAMES_ES`: clave inglesa → nombre español | `abilities.js`, `PokemonDetail` | **Sí** (columna en `abilities`) |
| `gameAbilities.json` | 306 KB | `{catalog, aliases, assignments, assignmentSources}` | No se importa en UI | No (intermedio) |
| `learnsets.json` | 1,33 MB | `{version, source, moves[866], moveDesc[865], items, tutors[100], byPokemon}` | `PokemonMovesPanel`, `moveCatalog.js` | **Sí** (documento JSONB) |
| `learnsets.js` | 2,5 KB | Helpers `getLearnset`, `moveName`, `moveDescription`, `moveItemName`, `tutorName` | Ídem | Adaptar a store API |
| `moves.js` | 52 KB | Movimientos por categoría `MO/MT/DT/Tutor` (legacy) | `moveCatalog.js` | No (legacy; se documenta) |
| `movePp.json` | 13 KB | `{costs, zCosts}` | `moveCatalog.js` → `ppCost` mostrado en `MoveDetail` | **Sí** (columna `moves.pp_cost`) |
| `moveCatalog.json` | 208 KB | `{moves[866]}` con `id, internalId, name, type, power, accuracy, category, description, categoryKey, itemId, tutorIndex, ppCost` | `MovesView`, `MoveDetail` | **Sí** (tabla `moves`) |
| `moveCatalog.js` | 7,6 KB | `getMoveEntry`, `getMoveLearners`, `getMoveSources`, `TYPE_ES`, `formatLevel` | Ídem | Adaptar a store API |
| `objectLocations.json` | 478 KB | `{items[821]}` con `name, category, locations[]` | `ObjectLocationsView`, `allItems.js`, `MoveDetail` | **Sí** (tabla `items` + JSONB `locations`) |
| `objectLocations.js` | 1,3 KB | `OBJECT_SEARCH_INDEX`, `normalizeText`, `objectLocationStats` | Ídem | Adaptar a store API |
| `allItems.js` | 335 B | Proyección `{id,name,category}` | `TeamBuilder` | Derivado de `items` |
| `itemGifts.json` | 29 KB | `{gifts[69]}` con `itemId, who, where, when, region, quote` | `ObjectLocationsView`, `MoveDetail` | **Sí** (documento JSONB) |
| `itemGifts.js` | 320 B | `giftsByItemId` (Map) | Ídem | Adaptar a store API |
| `equippableItems.json` | 6,6 KB | `{items[76]}` | No se usa en UI (usa `allItems`) | No (inactivo) |
| `pokemonAreas.json` | 1,71 MB | `{stats, ids{PokemonId:{wild[],trades[],notes[]}}}` | `pokemonAreas.js` → `PokemonDetail` | **Sí** (documento JSONB + notas editables) |
| `pokemonAreas.js` | 3,4 KB | `getPokemonAreas` normaliza `wild/trades/notes/source` | Ídem | Adaptar a store API |
| `quests.json` | 123 KB | `{groups[3], quests[144]}` con `title, description, objectives[], resolution` | `QuestsView` | **Sí** (tabla `quests`) |
| `quests.js` | 2,6 KB | `QUEST_SEARCH_INDEX`, `questGroups`, `questStats`, `GUIDE_CROSSWALK` | Ídem | Adaptar a store API |
| `guide.json` | 524 KB | `{regions[10], parts[25], chapters[77]}` con `sections[].blocks[]` | `GuiaView` (fetch) | **Sí** (documento JSONB) |
| `legendaries.js` | 23 KB | Array + helpers | `LegendariesView` | **Sí** (documento JSONB o tabla simple) |
| `faces.json` | 59 KB | 361 `{n,sub,tipo,nombre,id,sprite,codigo}` | `CarasView` | **Sí** (documento JSONB) |
| `faces.js` | 809 B | `FACE_SEARCH_INDEX`, `normalizeFaceText` | Ídem | Adaptar a store API |
| `formGroups.json` | 56 KB | Mapa ID base → `[{id,name,label,method}]` | `utils/formGroups.js` → `EvolutionTree` | **Sí** (documento JSONB) |
| `typeMeta.js` | 1,1 KB | 18 tipos: colores y nombres en español | `sprites.js`, `TypeFilter`, `moveCatalog` | Se mantiene en código (UI estática) |
| `typeChart.js` | 3,2 KB | `CHART[atacante][defensor]`, `effectivenessFor` | `TypeChartView`, `PokemonDetail` | Se mantiene en código (reglas del juego) |
| `appInfo.js` | 1,9 KB | `SOURCE_VERSION='1.1.5'`, keys de `localStorage` | `Home`, `UpdateButton` | Se mantiene en código + `app_meta` en BD |
| `pokemon_generated.json` / `.js` | 653 / 358 KB | 1010 entradas estilo PokeAPI | **No se usan**. Legacy | **No** (excluir del bundle) |
| `pokemonFull.js` | 7,6 KB | Primeros 151, helper PokeAPI | **No se usa** | **No** (legacy) |
| `story.js` | 1,7 KB | Guía placeholder | Solo `StoryView` (huérfano) | **No** |
| `reloadex.provenance.json` | 1,7 KB | `generatedAt`, `gameDataDir`, conteos y notas de procedencia | No se usa en UI | **Sí** (`app_meta.provenance`) |
| `equippableItems.js` | 153 B | `equippableItems` | No se usa | **No** |

`src/data/pokemonStats.js` **no existe**: los helpers están en `src/utils/pokemonStats.js` (`STAT_LABELS = {PS, Ataque, Defensa, At. Esp., Def. Esp., Velocidad}`).

---

## 3. Cadena de derivación de datos (importante para el admin)

```
Juego local (D:\Juegos\Reloaded, DLL/GML descifrados)
   ├─ buildReloadexData.mjs ──> reloadex.json ──> pokemonIndex.json ──> teamData.json
   ├─ buildAbilities.mjs ─────> abilities.js + abilityNames.es.js (+ gameAbilities.json)
   ├─ buildLearnsets.mjs ─────> learnsets.json ──> moveCatalog.json (con movePp.json)
   ┦ buildGameBaseStats.mjs ──> gameBaseStats.json ──> teamData.json
   ├─ buildPokemonAreas.mjs ──> pokemonAreas.json (usa pokemonIndex + legendaries + guía)
   ├─ buildQuests.mjs ────────> quests.json
   ├─ buildObjectLocations.mjs> objectLocations.json ──> allItems.js / equippableItems / itemGifts
   ├─ buildGuideData.mjs ─────> guide.json (desde wiki-cache.json)
   ├─ buildFaces.mjs ─────────> faces.json + public/caras
   └─ buildFormGroups.mjs ────> formGroups.json
```

Consecuencia: hoy un cambio en `reloadex.json` **no se propaga** a `pokemonIndex.json`, `teamData.json` ni a los índices de búsqueda. En el proyecto nuevo, esas proyecciones se generan **en el backend** a partir de la BD (una sola fuente de verdad). Los scripts generadores se dejan como herramienta de re-siembra, no como fuente en producción.

Scripts **fuera** de `build:data`/`build:all` (riesgo de desincronización heredado): `buildMovePp`, `buildMoveCatalog`, `buildFormGroups`, `buildTeamData`, `buildEquippableItems`, `buildItemGifts`.

---

## 4. Campos candidatos a edición (lista cerrada v1)

Decisión del usuario: **español únicamente** y **la mayor cantidad de campos posible** manteniendo paridad. Lista definitiva en `Docs/SCHEMA_SUPABASE.md`; resumen:

| Entidad | Campos editables v1 | No editable en v1 |
| --- | --- | --- |
| `pokemon` | `displayName`, `name`, `description`, `species`, `height`, `weight`, `types[]`, los 6 stats base, `abilities[]` (nombre/oculto), `formLabel`, `formName`, notas de área | reordenar evoluciones, IDs, sprites/shiny/cry (paths de assets) |
| `abilities` | `name`, `description`, `sortEs` | `key`, `id`, asignaciones Pokémon↔habilidad |
| `moves` | `name`, `description`, `power`, `ppCost`, `categoryKey`, `itemId`, `tutorIndex`, `accuracy` | `id`/`internalId`, learnsets por Pokémon |
| `items` | `name`, `category` | coordenadas/`locations[]` |
| `quests` | `title`, `description`, `objectives[]`, `resolution`, `groupLabel` | `id`, `gameId` |
| `pokemon_areas` | `notes[]` por Pokémon | `wild[]`, `trades[]` (derivados del juego) |
| `item_gifts` | `quote` por regalo | ids y metadatos |
| `guide` | bloques de texto de capítulos (edición JSON controlada, fase 3 avanzada) | estructura de regiones/partes |
| `app_meta` | `content_version`, nota de release | versión nativa (Gradle) |

---

## 5. Assets y contrato de rutas (no se cambia)

`public/`: **30 MB, 4994 archivos** → `sprites/normal` (1563 GIF), `sprites/shiny` (1608), `cries` (1381 MP3), `caras` (361), `icons/types` (20 small + 20 big + 18 HD SVG), iconos PWA (15), `logo-ui.png`/`logo-ui-new.png` (1,6 MB c/u), `logo-splash.webp`, `favicon.*`, `manifest.webmanifest`, `sw.js`.

`src/utils/sprites.js` construye rutas **absolutas** (`/sprites/normal/<id>.gif`, `/sprites/shiny/<shinyFile>`, `/cries/<id>.mp3`, `/icons/types/...`). El frontend nuevo conserva esas rutas y el backend/CDN debe servirlas tal cual. `android/` pesa **287 MB** y se mueve a `Frontend/android/` (decisión del usuario).

---

## 6. Versionado heredado

| Archivo | Valor |
| --- | --- |
| `package.json`, `src/data/appInfo.js`, `public/sw.js` | `1.1.5` / `reloadex-v1.1.5` |
| `android/app/build.gradle` | `versionName "1.1.3"`, `versionCode 15` |
| `tools/update-baseline.json` | `versionCode 17`, `nativeVersionCode 15`, `tag v1.1.5` |

Hay tres líneas de versión divergentes. En la migración se documenta la estrategia (Fase 4): una única fuente de versión web y generación de SW/manifest/Gradle; el updater nativo consulta GitHub Releases y en web depende del SW.

---

## 7. Incidencias heredadas que afectan la paridad

| ID | Incidencia | Tratamiento en la migración |
| --- | --- | --- |
| P1 | `dataLoader.js` hace `fetch('/data/<name>.json')` pero **no existe** `public/data` ni `dist/data`: `Pokedex` queda vacío y `GuiaView` se queda en spinner | Se sustituye esa capa por el cliente API (`/api/v1/datasets/...`). Es la solución prevista por el plan, no un rediseño |
| P2 | Los catch de `Pokedex`/`GuiaView` silencian el error | Misma capa API con errores visibles en consola; render idéntico cuando hay datos |
| P3 | `sw.js` guarda `.json` con cache-first bajo `reloadex-v1.1.5`: cambios de contenido sin subir versión quedan obsoletos | Fase 4: no cachear respuestas de API de forma agresiva; documentar |
| P4 | Fuentes de generación con rutas absolutas (`D:/Juegos/Reloaded/...`) | Parametrizar por variable de entorno en los scripts copiados |
| P5 | Contenido monolingüe: no hay i18next, todos los textos visibles están hardcodeados en español | Se mantiene así; el admin edita solo datos de juego en español |
| P6 | `pokemon_generated.*` (PokeAPI) convive con la fuente real | Excluir del bundle y marcar como legacy en el README |
| P7 | Datos de usuario en `localStorage` (`reloadex:favorites`, `reloadex:teams:v1`, versión/update) | No se migran a BD en v1; se documenta como área siguiente (no se cambia la UX) |

---

## 8. Checklist Fase 0

- [x] Leer repo fuente y mapear rutas, componentes, `src/data/*`, scripts y assets
- [x] Documentar tabla dataset → uso en UI (sección 2)
- [x] Definir lista cerrada de campos editables v1 (sección 4 + `SCHEMA_SUPABASE.md`)
- [ ] Crear proyecto Supabase: **pendiente de la cuenta del usuario** (decisión: preparar todo localmente)
- [x] `.env.example` en `Backend/` y `Frontend/`
- [x] Documentar diseño del schema en `Docs/SCHEMA_SUPABASE.md`
