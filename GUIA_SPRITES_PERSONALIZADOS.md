# Guía para Crear Sprites Personalizados - Pokémon Reloaded

## 📋 Requisitos

Para crear tu propio sprite personalizado necesitas:

1. **Editor de píxeles** recomendados:
   - Aseprite (de pago pero muy completo)
   - Piskel (gratis, online: https://www.piskelapp.com/)
   - GIMP (gratis)
   - Photoshop con grid de píxeles

2. **Archivos necesarios**: 11 archivos BMP en total

## 📐 Especificaciones Técnicas

### Walking Sprites (Sprites de Movimiento)
- **Dimensiones**: 76×31 píxeles
- **Estructura**: 4 frames horizontales de 19×31 píxeles cada uno
- **Formato**: BMP (Bitmap) de 24 bits
- **Transparencia**: Color magenta (#FF00FF)

### Battle Sprite
- **Dimensiones**: 80×80 píxeles
- **Formato**: BMP (Bitmap) de 24 bits
- **Transparencia**: Color magenta (#FF00FF)

## 📂 Archivos a Crear

Reemplaza `TuNombre` con el nombre que quieras para tu personaje:

### 1. Sprites de Caminata Normal (3 archivos)
- `TuNombre_D_strip4.bmp` - Caminando hacia ABAJO (FRONT en tu imagen)
- `TuNombre_U_strip4.bmp` - Caminando hacia ARRIBA (BACK en tu imagen)
- `TuNombre_R_strip4.bmp` - Caminando hacia la DERECHA (RIGHT en tu imagen)

> **Nota**: No necesitas crear sprites para caminar a la izquierda, el juego los refleja automáticamente.

### 2. Sprites de Bicicleta/Corriendo (3 archivos)
- `TuNombre_DB_strip4.bmp` - Corriendo hacia abajo
- `TuNombre_UB_strip4.bmp` - Corriendo hacia arriba
- `TuNombre_RB_strip4.bmp` - Corriendo hacia la derecha

### 3. Sprites de Pesca (3 archivos)
- `TuNombre_P_D_strip4.bmp` - Pescando hacia abajo
- `TuNombre_P_U_strip4.bmp` - Pescando hacia arriba
- `TuNombre_P_R_strip4.bmp` - Pescando hacia la derecha

### 4. Sprite de Giro (1 archivo)
- `TuNombre_Gira_strip4.bmp` - Animación de giro/rotación

### 5. Battle Sprite (1 archivo)
- `spr_TuNombre.bmp` - Tu sprite en batalla (como el de la derecha en tu imagen)

## 🎨 Proceso de Creación

### Paso 1: Crear el Battle Sprite
1. Crea un lienzo de **80×80 píxeles**
2. Dibuja tu personaje en pose de batalla (vista lateral o frontal)
3. Usa color magenta (#FF00FF) como fondo transparente
4. Guarda como `spr_TuNombre.bmp`

### Paso 2: Crear los Walking Sprites
1. Crea un lienzo de **76×31 píxeles**
2. Divide mentalmente en 4 secciones de 19×31 píxeles
3. Dibuja 4 frames de animación de caminata:
   - Frame 1: Pose neutral
   - Frame 2: Pie izquierdo adelante
   - Frame 3: Pose neutral
   - Frame 4: Pie derecho adelante
4. Repite para cada dirección (D, U, R)

### Paso 3: Crear Variantes (Bicicleta y Pesca)
1. Puedes duplicar los sprites de caminata normales
2. Modificar ligeramente para dar sensación de mayor velocidad o postura de pesca
3. O usar exactamente los mismos si no quieres hacer variantes

### Paso 4: Empaquetado
1. Coloca todos los archivos BMP en una carpeta
2. Comprime la carpeta en formato **.zip**
3. En el juego, ve a "Cargar aspecto propio (.zip)"
4. Selecciona tu archivo ZIP

## 💡 Tips y Recomendaciones

### Estilo Pixel Art
- Usa una paleta de colores limitada (10-20 colores)
- Los sprites del juego tienen un estilo chibi (cabeza grande, cuerpo pequeño)
- Mantén las proporciones: cabeza ≈ 40% de la altura total del sprite

### Animación
- Los 4 frames deben fluir suavemente
- El frame 1 y 3 suelen ser iguales (pose neutral)
- Frames 2 y 4 muestran los pasos

### Colores
- **IMPORTANTE**: El fondo DEBE ser magenta puro (#FF00FF, RGB: 255,0,255)
- Evita usar magenta en tu personaje
- Usa contornos oscuros para definir formas

### Basarse en Sprites Existentes
1. Abre uno de los sprites de Kate o Mark como referencia
2. Estudia las dimensiones y el estilo
3. Puedes modificarlos como base para tu personaje

## 🔧 Herramientas Útiles

### Piskel (Recomendado para principiantes)
1. Ve a https://www.piskelapp.com/
2. Create Sprite > Set size to 19×31 (para walking) u 80×80 (para battle)
3. Dibuja tu sprite
4. Export > PNG/BMP
5. Repite para crear los 4 frames

### Aseprite (Para usuarios avanzados)
1. New Sprite: 76×31 píxeles (walking) u 80×80 (battle)
2. Usa layers y frames para animar
3. Export Sprite Sheet: Horizontal strip, 4 frames
4. Guarda como BMP

## 📦 Ejemplo de Estructura de Carpeta

```
MiSprite/
├── Kirito_D_strip4.bmp
├── Kirito_U_strip4.bmp
├── Kirito_R_strip4.bmp
├── Kirito_DB_strip4.bmp
├── Kirito_UB_strip4.bmp
├── Kirito_RB_strip4.bmp
├── Kirito_P_D_strip4.bmp
├── Kirito_P_U_strip4.bmp
├── Kirito_P_R_strip4.bmp
├── Kirito_Gira_strip4.bmp
└── spr_Kirito.bmp
```

Comprimir "MiSprite" en "MiSprite.zip" y cargar en el juego.

## ⚠️ Problemas Comunes

| Problema | Solución |
|----------|----------|
| El sprite no aparece | Verifica que el fondo sea magenta puro (#FF00FF) |
| El sprite se ve cortado | Revisa que las dimensiones sean exactas (76×31 o 80×80) |
| La animación no funciona | Asegúrate de tener exactamente 4 frames horizontales |
| El juego no carga el ZIP | Verifica que todos los archivos estén en la raíz del ZIP, no en subcarpetas |
| Nombre no coincide | Todos los archivos deben tener el mismo nombre base (ej: "Kirito") |

## 🎯 Próximos Pasos

1. **Crea plantillas vacías** con las dimensiones correctas
2. **Dibuja tu personaje** en el battle sprite primero (es más grande y más fácil)
3. **Reduce el diseño** para los walking sprites
4. **Prueba en el juego** frecuentemente
5. **Ajusta** según sea necesario

---

¡Buena suerte creando tu sprite personalizado! 🎨✨
