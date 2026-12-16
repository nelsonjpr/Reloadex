# Explicación Visual de los Sprites

## 🎮 ¿Qué es cada archivo?

Basándome en la imagen que compartiste del personaje tipo Kirito de Sword Art Online, aquí está lo que representa cada archivo:

---

## 📦 1. Battle Sprite (`spr_NombrePersonaje.bmp`)

**Dimensiones**: 80×80 píxeles

Este es el sprite que aparece en la parte **derecha de tu imagen**, el personaje en pose de batalla más grande.

```
┌────────────────┐
│                │
│   [PERSONAJE]  │  ← Tu personaje en pose de batalla
│   en pose      │     (como el Kirito de tu imagen)
│   lateral      │
│                │
└────────────────┘
     80×80 px
```

**Se usa cuando**:
- Estás en batalla
- Apareces en menús
- Pantallas de diálogo importantes

---

## 🚶 2. Walking Sprites (`*_strip4.bmp`)

**Dimensiones**: 76×31 píxeles (4 frames de 19×31 cada uno)

Estos son los sprites pequeños de tu imagen, organizados en filas:

### `NombrePersonaje_D_strip4.bmp` (FRONT - Fila 1)
Caminando hacia **ABAJO** (viendo hacia la cámara)

```
┌──────┬──────┬──────┬──────┐
│Frame1│Frame2│Frame3│Frame4│  ← Animación de caminar hacia abajo
└──────┴──────┴──────┴──────┘
  19px   19px   19px   19px
        Total: 76×31 px
```

**Frames**:
- Frame 1: Pose neutral, pies juntos
- Frame 2: Pie izquierdo adelante
- Frame 3: Pose neutral (repetir Frame 1)
- Frame 4: Pie derecho adelante

---

### `NombrePersonaje_U_strip4.bmp` (BACK - Fila 2)
Caminando hacia **ARRIBA** (de espaldas)

```
┌──────┬──────┬──────┬──────┐
│ 🚶‍♂️ │ 🚶‍♂️ │ 🚶‍♂️ │ 🚶‍♂️ │  ← De espaldas, alejándose
└──────┴──────┴──────┴──────┘
```

---

### `NombrePersonaje_R_strip4.bmp` (RIGHT - Fila 3)
Caminando hacia la **DERECHA** (perfil derecho)

```
┌──────┬──────┬──────┬──────┐
│  →   │  →   │  →   │  →   │  ← Caminando a la derecha
└──────┴──────┴──────┴──────┘
```

> **Nota**: NO necesitas crear sprites para caminar a la izquierda.
> El juego automáticamente refleja los sprites de derecha para crear la izquierda.

---

### `NombrePersonaje_DB_strip4.bmp` (Corriendo hacia abajo)
Igual que `_D_` pero con animación más rápida/dinámica

---

### `NombrePersonaje_UB_strip4.bmp` (Corriendo hacia arriba)
Igual que `_U_` pero corriendo

---

### `NombrePersonaje_RB_strip4.bmp` (Corriendo hacia derecha)
Igual que `_R_` pero corriendo

---

### `NombrePersonaje_P_D_strip4.bmp` (Pescando hacia abajo)
Personaje en pose de pesca, mirando hacia abajo

```
┌──────┬──────┬──────┬──────┐
│ 🎣   │ 🎣   │ 🎣   │ 🎣   │  ← Animación de pescar
└──────┴──────┴──────┴──────┘
```

---

### `NombrePersonaje_P_U_strip4.bmp` (Pescando hacia arriba)
Personaje pescando de espaldas

---

### `NombrePersonaje_P_R_strip4.bmp` (Pescando hacia derecha)
Personaje pescando de perfil

---

### `NombrePersonaje_Gira_strip4.bmp` (Girando)
Animación de giro/rotación del personaje

```
┌──────┬──────┬──────┬──────┐
│  ↓   │  →   │  ↑   │  ←   │  ← Girando 360°
└──────┴──────┴──────┴──────┘
```

---

## 🎨 Referencia Visual de tu Imagen

Tu imagen muestra exactamente esta estructura:

```
┌─────────────────────────────────────────────┬──────────┐
│ FRONT  │ [🚶] [🚶] [🚶] [🚶]                │          │
│ (DOWN) │  1    2    3    4   ← 4 frames    │  BATTLE  │
├────────┼─────────────────────────────────────│  SPRITE  │
│ BACK   │ [🚶] [🚶] [🚶] [🚶]                │          │
│ (UP)   │  1    2    3    4                  │   [🗡️]   │
├────────┼─────────────────────────────────────│          │
│ LEFT   │ [🚶] [🚶] [🚶] [🚶]                │   80×80  │
│        │  1    2    3    4                  │          │
├────────┼─────────────────────────────────────│          │
│ RIGHT  │ [🚶] [🚶] [🚶] [🚶]                │          │
│        │  1    2    3    4                  │          │
└────────┴─────────────────────────────────────┴──────────┘
```

---

## 🎯 Proceso de Creación Simplificado

### Paso 1: Battle Sprite (el más fácil)
1. Dibuja tu personaje tipo Kirito en 80×80 píxeles
2. Pose de batalla, con espada
3. Vista de perfil o 3/4
4. Fondo magenta (#FF00FF)

### Paso 2: Sprite de Caminar Frontal (_D_)
1. Crea 4 versiones pequeñas (19×31 cada una)
2. Versión chibi de tu personaje
3. Ponlas horizontalmente en una imagen de 76×31

### Paso 3: Copiar y Modificar
1. Copia `_D_strip4.bmp` → `_U_strip4.bmp` (girar 180° o dibujar de espaldas)
2. Copia `_D_strip4.bmp` → `_R_strip4.bmp` (rotar de perfil)
3. Copia los tres anteriores para las versiones _DB, _UB, _RB (corriendo)
4. Copia los tres para las versiones _P_D, _P_U, _P_R (pescando, agregar caña)
5. Crea `_Gira_strip4.bmp` (animación de rotación)

---

## 🖌️ Paleta de Colores Sugerida (estilo Kirito)

Para un personaje tipo Kirito de Sword Art Online:

- **Negro**: #000000 (ropa, cabello)
- **Gris oscuro**: #404040 (sombras)
- **Blanco/Crema**: #F0F0E0 (acentos, piel)
- **Gris plata**: #C0C0C0 (espadas, metal)
- **Azul claro**: #80D0FF (efecto de espada)
- **Piel**: #FFDBAC (tonos de piel)
- **Magenta**: #FF00FF (SOLO para fondo transparente)

---

## ⚙️ Especificaciones Técnicas Exactas

| Archivo | Ancho | Alto | Frames | Uso |
|---------|-------|------|--------|-----|
| `*_D_strip4.bmp` | 76px | 31px | 4 | Caminar abajo |
| `*_U_strip4.bmp` | 76px | 31px | 4 | Caminar arriba |
| `*_R_strip4.bmp` | 76px | 31px | 4 | Caminar derecha |
| `*_DB_strip4.bmp` | 76px | 31px | 4 | Correr abajo |
| `*_UB_strip4.bmp` | 76px | 31px | 4 | Correr arriba |
| `*_RB_strip4.bmp` | 76px | 31px | 4 | Correr derecha |
| `*_P_D_strip4.bmp` | 76px | 31px | 4 | Pescar abajo |
| `*_P_U_strip4.bmp` | 76px | 31px | 4 | Pescar arriba |
| `*_P_R_strip4.bmp` | 76px | 31px | 4 | Pescar derecha |
| `*_Gira_strip4.bmp` | 76px | 31px | 4 | Girar |
| `spr_*.bmp` | 80px | 80px | 1 | Batalla |

**Total**: 11 archivos BMP

---

## 📐 Plantilla de Frame Individual

Cada frame de walking sprite (19×31 píxeles):

```
  19 píxeles de ancho
  ┌─────────────────┐  ─┐
  │     👤 👤 👤     │   │
  │      👤👤👤      │   │
  │     👕👕👕👕     │   │ 31
  │      👖👖        │   │ píxeles
  │      👖👖        │   │ de
  │      👞👞        │   │ alto
  └─────────────────┘  ─┘
```

Proporciones sugeridas:
- Cabeza: ~12 píxeles (40%)
- Torso: ~10 píxeles (32%)
- Piernas: ~9 píxeles (28%)

---

## 🚀 Siguiente Paso

1. Ejecuta: `python crear_plantillas_sprite.py`
2. Ingresa el nombre de tu personaje
3. Abre los archivos BMP generados
4. Dibuja siguiendo esta guía
5. Comprime en ZIP
6. ¡Carga en el juego!

---

¿Necesitas ayuda con algún paso específico? ¡Pregunta! 🎨
