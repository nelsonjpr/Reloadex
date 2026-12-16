# Cómo Crear Tu Sprite Personalizado - Tutorial Rápido

## 🚀 Inicio Rápido

### Opción 1: Usar el Script Automático (Recomendado)

1. **Instala Python** (si no lo tienes):
   - Descarga desde: https://www.python.org/downloads/
   - Durante la instalación marca "Add Python to PATH"

2. **Instala Pillow** (librería de imágenes):
   ```bash
   pip install pillow
   ```

3. **Ejecuta el script**:
   ```bash
   python crear_plantillas_sprite.py
   ```
   
4. **Ingresa el nombre de tu personaje** cuando te lo pida (ej: "Kirito")

5. **Se creará una carpeta** `Plantillas_TuNombre` con todos los archivos necesarios

### Opción 2: Manual

1. Lee la guía completa en `GUIA_SPRITES_PERSONALIZADOS.md`
2. Crea los archivos BMP manualmente con las dimensiones especificadas
3. Usa color magenta (#FF00FF) como fondo

## 📝 Resumen de Archivos Necesarios

Para un personaje llamado "Kirito" necesitas:

```
Kirito/
├── Kirito_D_strip4.bmp       (76×31) - Caminar abajo
├── Kirito_U_strip4.bmp       (76×31) - Caminar arriba
├── Kirito_R_strip4.bmp       (76×31) - Caminar derecha
├── Kirito_DB_strip4.bmp      (76×31) - Correr abajo
├── Kirito_UB_strip4.bmp      (76×31) - Correr arriba
├── Kirito_RB_strip4.bmp      (76×31) - Correr derecha
├── Kirito_P_D_strip4.bmp     (76×31) - Pescar abajo
├── Kirito_P_U_strip4.bmp     (76×31) - Pescar arriba
├── Kirito_P_R_strip4.bmp     (76×31) - Pescar derecha
├── Kirito_Gira_strip4.bmp    (76×31) - Girar
└── spr_Kirito.bmp            (80×80) - Battle sprite
```

## 🎨 Editores Recomendados

### Para Principiantes:
- **Piskel** (online, gratis): https://www.piskelapp.com/
- **Microsoft Paint** (viene con Windows, básico pero funcional)

### Para Intermedios:
- **GIMP** (gratis): https://www.gimp.org/
- **Paint.NET** (gratis, solo Windows): https://www.getpaint.net/

### Para Avanzados:
- **Aseprite** (de pago, $19.99): https://www.aseprite.org/
- **GraphicsGale** (gratis): https://graphicsgale.com/

## 🎯 Proceso Paso a Paso

### 1️⃣ Genera las Plantillas
```bash
python crear_plantillas_sprite.py
```
Ingresa: `Kirito` (o el nombre que prefieras)

### 2️⃣ Dibuja el Battle Sprite (el más grande)
- Abre `spr_Kirito.bmp`
- Es 80×80 píxeles
- Dibuja tu personaje como en la imagen que compartiste (vista de perfil o frontal)
- Mantén el fondo magenta

### 3️⃣ Dibuja los Walking Sprites
- Abre cada archivo `*_strip4.bmp`
- Son 76×31 píxeles (4 frames de 19×31)
- Dibuja 4 poses de caminata:
  - Frame 1: Pose neutral
  - Frame 2: Paso izquierdo
  - Frame 3: Pose neutral (igual que frame 1)
  - Frame 4: Paso derecho

### 4️⃣ Haz las Variantes
Para simplificar puedes:
- Copiar `Kirito_D_strip4.bmp` como `Kirito_DB_strip4.bmp` (versión corriendo)
- Copiar `Kirito_D_strip4.bmp` como `Kirito_P_D_strip4.bmp` (versión pescando)
- Y así con todas las direcciones

O modificarlos ligeramente para dar más variedad.

### 5️⃣ Empaqueta y Prueba
1. Selecciona TODOS los archivos .bmp
2. Clic derecho > "Enviar a" > "Carpeta comprimida"
3. Renombra el ZIP a `Kirito.zip`
4. En el juego: "Cargar aspecto propio (.zip)"
5. Selecciona tu archivo
6. ¡Prueba!

## 💡 Tips Rápidos

- **Fondo magenta obligatorio**: RGB(255, 0, 255) o #FF00FF
- **No uses magenta en tu personaje**: se volverá transparente
- **Mantén el estilo chibi**: cabeza grande, cuerpo pequeño
- **Mira los sprites de Kate/Mark** como referencia:
  ```
  D:\reloaded\Proyecto Reloaded The Last Beta 1.9.3.2 x64\data\char_custom\
  ```

## 🆘 Ayuda Rápida

| Problema | Solución |
|----------|----------|
| "No tengo Python" | Descarga de python.org e instala |
| "No sé dibujar pixel art" | Usa Piskel, tiene tutoriales integrados |
| "El sprite no se carga" | Verifica que el fondo sea magenta puro |
| "Se ve borroso" | Asegúrate de NO redimensionar, debe ser pixel-perfect |

## 📚 Recursos Útiles

- **Paletas de colores**: https://lospec.com/palette-list
- **Tutorial de pixel art**: https://blog.studiominiboss.com/pixelart
- **Sprites de referencia**: Carpeta char_custom del juego

---

**¿Preguntas?** Revisa `GUIA_SPRITES_PERSONALIZADOS.md` para más detalles.
