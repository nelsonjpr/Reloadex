# Plan: Mapas con áreas resaltadas en PokemonDetail

## 🎯 Objetivo
Mostrar el mapa visual del juego con las áreas donde se encuentra cada Pokémon resaltadas en rojo, igual que en Pokémon Reloaded.

## 📁 Recursos disponibles

### Mapas del juego (4 regiones, 3 estilos cada una)
📂 `D:\Trabajo\Juegos\Reloadex\mapas-juego\mapas-juego\`

**Mapa 1 (3 estilos):**
- `mapa1-estilo1.png` (37.7 KB) - Original
- `mapa1-estilo2.png` (39.2 KB) - Variante 1  
- `mapa1-estilo3.png` (33.3 KB) - Variante 2

**Mapa 2 (3 estilos):**
- `mapa2-estilo1.png` (27.1 KB)
- `mapa2-estilo2.png` (28.4 KB)
- `mapa2-estilo3.png` (26.4 KB)

**Mapa 3 (3 estilos + versiones con zonas ocultas):**
- `mapa3-estilo1.png` (16.1 KB)
- `mapa3-estilo1-con-zonas-ocultas.png` (18.7 KB)
- `mapa3-estilo2.png` (17.8 KB)
- `mapa3-estilo2-con-zonas-ocultas.png` (20.5 KB)
- `mapa3-estilo3.png` (16.0 KB)
- `mapa3-estilo3-con-zonas-ocultas.png` (18.8 KB)

**Mapa 4 (3 estilos):**
- `mapa4-estilo1.png` (20.1 KB)
- `mapa4-estilo2.png` (21.0 KB)
- `mapa4-estilo3.png` (20.7 KB)

**Total:** ~300 KB (muy ligero)

### Datos actuales de áreas
📂 `Frontend/dist/datasets/pokemonAreas.json`

**Estructura por Pokémon:**
```json
{
  "ids": {
    "1": {
      "wild": [
        {
          "zone": "Bosque Centauri",
          "detail": "Caminando",
          "when": "Día y noche",
          "level": "2-80",
          "weight": 10
        }
      ],
      "trades": [],
      "notes": []
    }
  }
}
```

## 🔍 Análisis de viabilidad

### ✅ FÁCIL - Opción 1: Mapas estáticos por región

**Concepto:**
- Cada región del juego tiene su mapa base
- Cuando un Pokémon aparece en esa región, se muestra el mapa completo
- Texto debajo indica la zona específica (como ya funciona)

**Pros:**
- ✅ Implementación muy simple (1-2 horas)
- ✅ No requiere editar imágenes
- ✅ Ya tenemos los mapas listos
- ✅ Ayuda visual inmediata

**Contras:**
- ⚠️ No resalta áreas específicas
- ⚠️ Usuario debe leer el texto para ubicarse

**Implementación:**
```javascript
// En PokemonAreaPanel
const getMapForZone = (zoneName) => {
  if (!zoneName) return null;
  
  // Mapear zonas a mapas
  const zoneToMap = {
    // Mapa 1
    'Ciudad Nerea': '/maps/mapa1.png',
    'Ruta 1': '/maps/mapa1.png',
    'Bosque Centauri': '/maps/mapa1.png',
    
    // Mapa 2  
    'Ciudad Puerto': '/maps/mapa2.png',
    'Ruta 5': '/maps/mapa2.png',
    
    // Mapa 3
    'Cueva Oscura': '/maps/mapa3.png',
    
    // Mapa 4
    'Liga Pokémon': '/maps/mapa4.png',
  };
  
  return zoneToMap[zoneName];
};
```

### 🔧 MODERADO - Opción 2: Mapas con overlays rojos pre-generados

**Concepto:**
- Crear versiones de cada mapa con zonas resaltadas en rojo
- Ejemplo: `mapa1-bosque-centauri.png`, `mapa1-ruta-1.png`
- Mostrar el mapa correspondiente según la zona

**Pros:**
- ✅ Resaltado profesional como en el juego
- ✅ No requiere procesamiento en tiempo real
- ✅ Ligero (~10-15 KB por variante)

**Contras:**
- ⏱️ Requiere editar manualmente cada zona (~50-100 imágenes)
- 📦 Aumenta tamaño del bundle (~500 KB - 1 MB)
- 🔧 Mantenimiento al agregar nuevas zonas

**Proceso:**
1. Listar todas las zonas únicas en pokemonAreas.json
2. Para cada zona, crear versión del mapa con área en rojo
3. Mapear zona → imagen específica

### ⚠️ COMPLEJO - Opción 3: Canvas dinámico con overlays

**Concepto:**
- Cargar mapa base
- Dibujar overlay rojo dinámicamente con Canvas
- Coordenadas de zonas en JSON

**Pros:**
- ✅ Flexible y escalable
- ✅ No requiere múltiples imágenes
- ✅ Fácil de actualizar

**Contras:**
- 🔴 Requiere mapear coordenadas de TODAS las zonas manualmente
- 🔴 Complejo de implementar (~8-12 horas)
- 🔴 Requiere datos de coordenadas que no tenemos

## 💡 Recomendación: **Opción 1 + Mejora gradual**

### Fase 1 (AHORA - 1-2 horas):
Implementar mapas estáticos por región:

```javascript
// PokemonAreaPanel modificado
<Card>
  <SectionTitle icon={MapPin}>Dónde capturarlo</SectionTitle>
  
  {/* Mapa de la región */}
  {mapImage && (
    <div className="mt-4 rounded-2xl overflow-hidden border border-white/10">
      <img 
        src={mapImage} 
        alt={`Mapa de ${regionName}`}
        className="w-full h-auto"
      />
      <p className="p-2 text-xs text-center text-white/50 bg-black/20">
        📍 Ubicación marcada en el mapa
      </p>
    </div>
  )}
  
  {/* Lista de zonas específicas (como ahora) */}
  {wild.map((loc, i) => (
    <div key={i} className="...">
      <p className="text-sm font-semibold">{loc.zone}</p>
      {/* ... resto del código actual ... */}
    </div>
  ))}
</Card>
```

**Resultado:**
- Usuario ve mapa completo de la región
- Puede ubicarse visualmente
- Texto indica zona exacta
- Implementación rápida y efectiva

### Fase 2 (FUTURO - opcional):
Si queremos resaltados específicos:
1. Usar herramienta gráfica para marcar zonas en rojo
2. Generar ~50-80 variantes de mapas
3. Actualizar mapeo de zonas

## 📊 Mapeo de zonas a regiones

Necesitamos crear este mapeo revisando los datos:

```javascript
// scripts/mapZonesToRegions.mjs
import pokemonAreas from '../dist/datasets/pokemonAreas.json';

const zones = new Set();
Object.values(pokemonAreas.ids).forEach(entry => {
  entry.wild?.forEach(w => zones.add(w.zone));
});

console.log(Array.from(zones).sort());
// Output: Lista de TODAS las zonas únicas
```

Luego agrupar manualmente:
- Mapa 1: Zona inicial, primeras rutas
- Mapa 2: Zona intermedia  
- Mapa 3: Zonas finales
- Mapa 4: Liga y postgame

## 🎨 Estilo visual

```javascript
<div className="relative rounded-2xl overflow-hidden border border-white/10">
  <img 
    src={mapPath}
    alt="Mapa del juego"
    className="w-full h-auto"
    loading="lazy"
  />
  
  {/* Overlay con nombre de región */}
  <div className="absolute top-2 left-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-sm">
    <p className="text-xs font-semibold text-white">
      {regionName}
    </p>
  </div>
  
  {/* Indicador visual */}
  <div className="absolute bottom-2 right-2 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-crimson/80 backdrop-blur-sm">
    <MapPin size={12} className="text-white" />
    <span className="text-xs font-semibold text-white">
      Zona disponible
    </span>
  </div>
</div>
```

## 📝 Pasos de implementación (Fase 1)

### 1. Mover mapas a public/ (5 min)
```bash
mkdir Frontend/public/maps
cp mapas-juego/mapas-juego/*.png Frontend/public/maps/
```

### 2. Crear mapeo de zonas (30 min)
```javascript
// Frontend/src/data/zoneMaps.js
export const zoneToMapRegion = {
  // Región 1
  'Ciudad Nerea': 'mapa1',
  'Ruta 1': 'mapa1',
  'Bosque Centauri': 'mapa1',
  // ... resto de zonas
};

export const mapRegionNames = {
  'mapa1': 'Región Inicial',
  'mapa2': 'Región Central',
  'mapa3': 'Región Final',
  'mapa4': 'Liga Pokémon'
};

export function getMapForZone(zoneName) {
  const region = zoneToMapRegion[zoneName];
  if (!region) return null;
  
  return {
    path: `/maps/${region}-estilo1.png`, // Usar estilo 1 por defecto
    region,
    name: mapRegionNames[region]
  };
}
```

### 3. Modificar PokemonAreaPanel (30 min)
```javascript
// Importar helper
import { getMapForZone } from '../data/zoneMaps';

// En el componente
const firstZone = wild[0]?.zone;
const mapInfo = getMapForZone(firstZone);

// En el render
{mapInfo && (
  <div className="mt-4 mb-6 rounded-2xl overflow-hidden border border-white/10">
    <img 
      src={mapInfo.path}
      alt={`Mapa - ${mapInfo.name}`}
      className="w-full h-auto"
      loading="lazy"
    />
    <div className="flex items-center justify-between gap-2 p-3 bg-black/20">
      <span className="text-xs text-white/60">{mapInfo.name}</span>
      <span className="text-xs text-crimson font-semibold">📍 Ver ubicación abajo</span>
    </div>
  </div>
)}
```

### 4. Testing (10 min)
- Verificar que se muestran mapas correctos
- Comprobar carga lazy
- Verificar responsive

## 🎯 Resultado esperado

**Antes:**
```
Dónde capturarlo
├─ Bosque Centauri
│  Caminando · Día y noche
│  Nv. 2-80
```

**Después:**
```
Dónde capturarlo
├─ [IMAGEN: Mapa Región Inicial]
│  Región Inicial · 📍 Ver ubicación abajo
│
├─ Bosque Centauri  
│  Caminando · Día y noche
│  Nv. 2-80
```

## 📊 Impacto

**Bundle size:**
- 4 mapas × 3 estilos = 12 imágenes
- Usando estilo 1 solamente: 4 imágenes (~100 KB)
- Con lazy loading: 0 KB inicial, carga bajo demanda

**UX:**
- ✅ Usuario ve contexto visual inmediato
- ✅ Ayuda a nuevos jugadores ubicarse
- ✅ Profesional y pulido
- ✅ Fácil de mantener

---

**¿Procedemos con Fase 1 (1-2 horas) o prefieres otra opción?**
