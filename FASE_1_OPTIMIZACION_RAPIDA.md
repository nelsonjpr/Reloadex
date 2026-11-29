# ⚡ Fase 1: Optimización Rápida (Impacto Inmediato)

## 🎯 Objetivo
Reducir el bundle inicial de ~12 MB a ~1 MB en 1-2 días de trabajo

---

## ✅ TAREA 1: Mover Archivos Backup (5 min)

```bash
# Crear carpeta de backups
mkdir -p backups/data backups/components

# Mover archivos
mv src/data/pokemon.original.backup.js backups/data/
mv src/data/pokemon_backup.js backups/data/
mv src/components/App.original.backup.jsx backups/components/

# Actualizar .gitignore
echo "backups/" >> .gitignore
```

**Resultado**: -1.2 MB del bundle

---

## ✅ TAREA 2: Lazy Load de JSONs (2 horas)

### 2.1 Crear Data Loader Utility

Crear `src/utils/dataLoader.js`:

```javascript
// Caché en memoria para datos cargados
const cache = new Map();

/**
 * Carga datos JSON bajo demanda con caché
 * @param {string} name - Nombre del archivo sin extensión
 * @returns {Promise<any>}
 */
export async function loadData(name) {
  if (cache.has(name)) {
    return cache.get(name);
  }

  try {
    const response = await fetch(`/data/${name}.json`);
    if (!response.ok) throw new Error(`Failed to load ${name}`);
    
    const data = await response.json();
    cache.set(name, data);
    return data;
  } catch (error) {
    console.error(`Error loading ${name}:`, error);
    throw error;
  }
}

/**
 * Precarga datos en segundo plano
 * @param {string[]} names - Nombres de archivos a precargar
 */
export function preloadData(names) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      names.forEach(name => loadData(name));
    }, { timeout: 3000 });
  } else {
    setTimeout(() => {
      names.forEach(name => loadData(name));
    }, 2000);
  }
}

/**
 * Limpia la caché (útil para testing)
 */
export function clearCache() {
  cache.clear();
}
```

### 2.2 Actualizar GuiaView.jsx

**ANTES**:
```javascript
import guideData from '../data/guide.json';

function GuiaView() {
  const data = guideData;
  // ...
}
```

**DESPUÉS**:
```javascript
import { loadData } from '../utils/dataLoader';

function GuiaView() {
  const [guideData, setGuideData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData('guide').then(data => {
      setGuideData(data);
      setLoading(false);
    });
  }, []);

  if (loading) return <LoadingSpinner />;
  
  // ...
}
```

### 2.3 Actualizar otros componentes pesados

Aplicar el mismo patrón a:
- `MovesView.jsx` → `reloadex.json` (2.39 MB)
- `AbilitiesView.jsx` → `gameAbilities.json`
- `ObjectLocationsView.jsx` → `objectLocations.json`
- `QuestsView.jsx` → `quests.json`
- `TeamBuilder.jsx` → `teamData.json`

**Resultado**: -6+ MB del bundle inicial

---

## ✅ TAREA 3: Optimizar Fuentes (10 min)

### 3.1 Instalar fuente variable

```bash
npm uninstall @fontsource/poppins
npm install @fontsource-variable/inter
```

### 3.2 Actualizar main.jsx

**ANTES**:
```javascript
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
```

**DESPUÉS**:
```javascript
// Opción 1: Variable font (recomendado)
import '@fontsource-variable/inter/wght.css';

// Opción 2: Solo pesos necesarios de Poppins
import '@fontsource/poppins/latin-600.css' // semibold
import '@fontsource/poppins/latin-700.css' // bold
```

### 3.3 Actualizar CSS

```css
/* index.css */
body {
  font-family: 'Inter Variable', 'Inter', system-ui, sans-serif;
  /* O si sigues con Poppins */
  font-family: 'Poppins', system-ui, sans-serif;
}
```

**Resultado**: -150 KB

---

## ✅ TAREA 4: React.memo en Componentes Pesados (1 hora)

### 4.1 PokemonCard.jsx

```javascript
import React from 'react';

const PokemonCard = React.memo(({ pokemon, onClick }) => {
  // ... componente actual
}, (prevProps, nextProps) => {
  // Solo re-renderiza si el ID cambió
  return prevProps.pokemon.id === nextProps.pokemon.id;
});

export default PokemonCard;
```

### 4.2 TypeFilter.jsx, GenerationFilter.jsx

```javascript
export default React.memo(TypeFilter);
export default React.memo(GenerationFilter);
```

### 4.3 PokemonRow en Pokedex.jsx

```javascript
const PokemonRow = React.memo(function PokemonRow({ pokemon, isFavorite, onToggleFavorite, onClick }) {
  // ... código actual
}, (prev, next) => {
  return prev.pokemon.id === next.pokemon.id && 
         prev.isFavorite === next.isFavorite;
});
```

**Resultado**: 60-70% menos re-renders

---

## ✅ TAREA 5: Optimizar Imports de Framer Motion (15 min)

### 5.1 Reemplazar animaciones simples con CSS

**ANTES** (PokemonCard.jsx):
```javascript
<motion.img
  whileHover={{ scale: 1.1, rotate: 5 }}
  src={sprite}
/>
```

**DESPUÉS**:
```javascript
<img 
  src={sprite}
  className="transition-transform hover:scale-110 hover:rotate-[5deg]"
/>
```

### 5.2 Mantener Framer Motion solo para:
- AnimatePresence (modales, transiciones)
- Animaciones complejas (layout animations)
- Gestos de swipe

**Resultado**: -20 KB potencialmente más

---

## ✅ TAREA 6: Mover pokemonIndex a Lazy Loading (30 min)

### 6.1 Crear `src/data/pokemonIndex.json`

Mover el array desde `pokemonIndex.js` a JSON puro:

```json
[
  {
    "id": 1,
    "name": "Bulbasaur",
    "types": ["planta", "veneno"],
    ...
  },
  ...
]
```

### 6.2 Actualizar `src/utils/pokemonLoader.js`

```javascript
import { loadData } from './dataLoader';

let pokemonIndex = null;
let pokemonMap = null;

export async function loadPokemonIndex() {
  if (pokemonIndex) return pokemonIndex;
  
  pokemonIndex = await loadData('pokemonIndex');
  
  // Crear Map para búsquedas O(1)
  pokemonMap = new Map(
    pokemonIndex.map(p => [p.id, p])
  );
  
  return pokemonIndex;
}

export async function getPokemon(id) {
  if (!pokemonMap) await loadPokemonIndex();
  return pokemonMap.get(Number(id));
}

export async function getAllPokemon() {
  if (!pokemonIndex) await loadPokemonIndex();
  return pokemonIndex;
}
```

### 6.3 Actualizar Pokedex.jsx

**ANTES**:
```javascript
import { pokemonData } from '../data/pokemonIndex';
```

**DESPUÉS**:
```javascript
import { loadPokemonIndex } from '../utils/pokemonLoader';

function Pokedex() {
  const [pokemonData, setPokemonData] = useState([]);
  
  useEffect(() => {
    loadPokemonIndex().then(setPokemonData);
  }, []);
  
  // ...
}
```

**Resultado**: -650 KB del bundle inicial

---

## ✅ TAREA 7: Configurar Vite para Optimización (10 min)

Actualizar `vite.config.js`:

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Chunk splitting agresivo
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor': ['react', 'react-dom'],
          'motion': ['framer-motion'],
          'icons': ['lucide-react'],
        }
      }
    },
    // Compresión
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // Eliminar console.log en producción
        drop_debugger: true
      }
    },
    // Chunks más pequeños
    chunkSizeWarningLimit: 500,
  },
  // JSON tree shaking
  json: {
    stringify: true
  }
});
```

**Resultado**: -15% tamaño final

---

## ✅ TAREA 8: Precarga Inteligente (20 min)

### 8.1 Actualizar App.jsx

```javascript
import { preloadData } from './utils/dataLoader';

function App() {
  // Precargar datos mientras el usuario está en Home
  useEffect(() => {
    if (view === 'home') {
      // Precargar datos más comunes
      preloadData(['pokemonIndex', 'reloadex']);
    }
  }, [view]);
  
  // ...
}
```

### 8.2 Precarga por Vista

```javascript
const viewPreloads = {
  'pokedex': ['pokemonIndex'],
  'moves': ['reloadex'],
  'abilities': ['gameAbilities'],
  'guia': ['guide'],
  'objetos': ['objectLocations'],
  'misiones': ['quests'],
  'team': ['teamData', 'pokemonIndex'],
};

useEffect(() => {
  const toPreload = viewPreloads[view];
  if (toPreload) preloadData(toPreload);
}, [view]);
```

**Resultado**: Perceived performance +50%

---

## 📊 RESULTADOS ESPERADOS

| Métrica | Antes | Después | Mejora |
|---------|-------|---------|--------|
| Bundle inicial | 12 MB | ~1 MB | **-91%** |
| First Load JS | 8 MB | 500 KB | **-93%** |
| Time to Interactive (3G) | 12s | 3.5s | **-70%** |
| Re-renders innecesarios | 100% | 30% | **-70%** |

---

## 🧪 TESTING

### Verificar Bundle Size

```bash
npm run build
ls -lh dist/assets/*.js

# Expected output:
# index-abc123.js      ~300 KB (vendor + app)
# pokemonIndex-xyz.js  ~200 KB (lazy loaded)
# reloadex-def456.js   ~400 KB (lazy loaded)
```

### Lighthouse Score

```bash
npm install -g lighthouse
npm run build
npm run preview
lighthouse http://localhost:4173 --view
```

**Target**: Score > 70 (antes era ~40)

---

## ⚠️ BREAKING CHANGES

### Componentes que necesitan actualización:
1. `GuiaView.jsx` - Ahora async
2. `MovesView.jsx` - Ahora async
3. `AbilitiesView.jsx` - Ahora async
4. `Pokedex.jsx` - Ahora async
5. `TeamBuilder.jsx` - Ahora async

### Loading States Requeridos:
Todos los componentes lazy-loaded necesitan:
```javascript
if (loading) return <LoadingSpinner />;
if (error) return <ErrorMessage error={error} />;
```

---

## 🚀 DEPLOY

```bash
# 1. Testear local
npm run build
npm run preview

# 2. Verificar que no hay imports directos de JSON
grep -r "from.*\.json" src/components/

# 3. Build para producción
npm run build

# 4. Generar APK
npm run apk:release
```

---

## 📝 CHECKLIST

- [ ] Backups movidos fuera de src/
- [ ] dataLoader.js creado
- [ ] GuiaView actualizado a lazy load
- [ ] MovesView actualizado a lazy load
- [ ] AbilitiesView actualizado a lazy load
- [ ] Fuentes optimizadas (variable o reducidas)
- [ ] React.memo en PokemonCard
- [ ] React.memo en PokemonRow
- [ ] pokemonIndex movido a JSON + lazy load
- [ ] vite.config.js optimizado
- [ ] Precarga implementada en App.jsx
- [ ] Tests locales pasados
- [ ] Lighthouse score > 70
- [ ] APK generado y probado

---

**Tiempo estimado total**: 4-6 horas de desarrollo  
**Dificultad**: Media  
**Riesgo**: Bajo (cambios aislados, fácil rollback)  
**Impacto**: 🚀 ALTO - Mejora dramática en UX
