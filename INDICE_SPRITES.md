# 📑 Índice Completo - Sprites Personalizados

## 🎯 Por Dónde Empezar

```
       ┌─────────────────────────────────┐
       │  ¿Primera vez?                 │
       │  👉 EMPIEZA_AQUI.md            │
       └────────────┬────────────────────┘
                    │
                    ▼
       ┌─────────────────────────────────┐
       │  ¿Quieres tutorial completo?   │
       │  👉 COMO_USAR.md                │
       └────────────┬────────────────────┘
                    │
                    ▼
       ┌─────────────────────────────────┐
       │  ¿No entiendes los archivos?   │
       │  👉 EXPLICACION_VISUAL.md       │
       └────────────┬────────────────────┘
                    │
                    ▼
       ┌─────────────────────────────────┐
       │  ¿Necesitas especificaciones?  │
       │  👉 GUIA_SPRITES_PERSONALIZADOS │
       └─────────────────────────────────┘
```

---

## 📚 Documentación Disponible

### 🟢 Para Empezar

| Archivo | Nivel | Tiempo | Descripción |
|---------|-------|---------|-------------|
| **EMPIEZA_AQUI.md** | Principiante | 3 min | **Comienza aquí** - Guía de inicio ultra-rápida |
| **COMO_USAR.md** | Principiante | 10 min | Tutorial paso a paso completo |

### 🔵 Para Entender

| Archivo | Nivel | Tiempo | Descripción |
|---------|-------|---------|-------------|
| **EXPLICACION_VISUAL.md** | Principiante | 15 min | Qué significa cada archivo sprite, con diagramas |
| **RESUMEN_COMPLETO.md** | Intermedio | 20 min | Resumen ejecutivo de todo el kit |

### 🟣 Para Profundizar

| Archivo | Nivel | Tiempo | Descripción |
|---------|-------|---------|-------------|
| **GUIA_SPRITES_PERSONALIZADOS.md** | Intermedio | 30 min | Especificaciones técnicas completas |
| **README_SPRITES.md** | Todos | 10 min | Resumen general del proyecto |

---

## 🛠️ Scripts y Herramientas

### Python Scripts (Multiplataforma)

| Script | Uso | Descripción |
|--------|-----|-------------|
| `crear_plantillas_sprite.py` | `python crear_plantillas_sprite.py` | Genera 11 plantillas BMP automáticamente |
| `verificar_sprites.py` | `python verificar_sprites.py <carpeta>` | Verifica dimensiones, formato y transparencia |

### Scripts Windows (Doble Clic)

| Archivo | Acción |
|---------|--------|
| `1_CREAR_PLANTILLAS.bat` | Ejecuta el creador de plantillas |
| `2_VERIFICAR_SPRITES.bat` | Ejecuta el verificador |

---

## 🗂️ Estructura de Carpetas

```
Reloadex/
│
├── 📄 DOCUMENTACIÓN
│   ├── EMPIEZA_AQUI.md              ⭐ COMIENZA AQUÍ
│   ├── COMO_USAR.md                 Tutorial completo
│   ├── EXPLICACION_VISUAL.md        Guía visual
│   ├── GUIA_SPRITES_PERSONALIZADOS  Especificaciones
│   ├── README_SPRITES.md            Resumen general
│   ├── RESUMEN_COMPLETO.md          Resumen ejecutivo
│   └── INDICE_SPRITES.md            Este archivo
│
├── 🐍 SCRIPTS PYTHON
│   ├── crear_plantillas_sprite.py   Generador de plantillas
│   └── verificar_sprites.py         Verificador de sprites
│
├── 🖱️ SCRIPTS WINDOWS
│   ├── 1_CREAR_PLANTILLAS.bat       Fácil: Crear
│   └── 2_VERIFICAR_SPRITES.bat      Fácil: Verificar
│
└── 📁 PLANTILLAS GENERADAS
    └── Plantillas_<Nombre>/
        ├── <Nombre>_D_strip4.bmp
        ├── <Nombre>_U_strip4.bmp
        ├── ... (11 archivos total)
        └── README.txt
```

---

## 🎓 Rutas de Aprendizaje

### 🚀 Ruta Rápida (30 minutos)
1. Lee `EMPIEZA_AQUI.md` (3 min)
2. Ejecuta `1_CREAR_PLANTILLAS.bat` (1 min)
3. Lee `EXPLICACION_VISUAL.md` (10 min)
4. Dibuja tus sprites básicos (10 min)
5. Ejecuta `2_VERIFICAR_SPRITES.bat` (1 min)
6. Empaqueta y prueba (5 min)

### 📚 Ruta Completa (2 horas)
1. Lee `EMPIEZA_AQUI.md`
2. Lee `COMO_USAR.md` completo
3. Estudia sprites originales (Kate/Mark)
4. Lee `EXPLICACION_VISUAL.md`
5. Lee `GUIA_SPRITES_PERSONALIZADOS.md`
6. Genera plantillas
7. Dibuja battle sprite (30 min)
8. Dibuja walking sprites (45 min)
9. Verifica y ajusta
10. Empaqueta y prueba

### 🎨 Ruta Artística (4+ horas)
1. Estudia todos los documentos
2. Estudia sprites originales del juego
3. Investiga paletas de colores
4. Lee tutoriales de pixel art externos
5. Dibuja battle sprite con detalle
6. Dibuja walking sprites únicos para cada dirección
7. Crea variantes únicas para correr y pescar
8. Perfecciona la animación
9. Verifica y pulir detalles
10. Prueba en el juego

---

## 🔍 Búsqueda Rápida

### "¿Cómo hago...?"

| Pregunta | Respuesta en... |
|----------|-----------------|
| "¿Cómo empiezo?" | `EMPIEZA_AQUI.md` |
| "¿Qué dimensiones uso?" | `GUIA_SPRITES_PERSONALIZADOS.md` → Especificaciones |
| "¿Qué es cada archivo BMP?" | `EXPLICACION_VISUAL.md` |
| "¿Cómo dibujo la animación?" | `GUIA_SPRITES_PERSONALIZADOS.md` → Animación |
| "¿Qué editores uso?" | `COMO_USAR.md` → Editores Recomendados |
| "¿Cómo verifico mis sprites?" | Ejecuta `verificar_sprites.py` |
| "¿Puedo simplificar el proceso?" | `README_SPRITES.md` → FAQ |
| "¿Qué colores uso?" | `RESUMEN_COMPLETO.md` → Paletas |

### "Tengo un problema..."

| Problema | Solución en... |
|----------|----------------|
| "No se carga en el juego" | `README_SPRITES.md` → Solución de Problemas |
| "El sprite se ve cortado" | `GUIA_SPRITES_PERSONALIZADOS.md` → Problemas Comunes |
| "No tengo Python" | `COMO_USAR.md` → Opción 1 |
| "No sé dibujar pixel art" | `COMO_USAR.md` → Editores / `RESUMEN_COMPLETO.md` → Recursos |
| "Las dimensiones no coinciden" | Ejecuta `verificar_sprites.py` |
| "Partes son invisibles" | `GUIA_SPRITES_PERSONALIZADOS.md` → Colores |

---

## 📊 Resumen de Especificaciones

### Walking Sprites
```
┌────────────────────────────────┐
│  76 × 31 píxeles              │
│  ┌──────┬──────┬──────┬──────┐│
│  │ 19×31│ 19×31│ 19×31│ 19×31││
│  │Frame1│Frame2│Frame3│Frame4││
│  └──────┴──────┴──────┴──────┘│
│  Formato: BMP, Fondo: Magenta │
└────────────────────────────────┘
```

### Battle Sprite
```
┌────────────────────────────────┐
│       80 × 80 píxeles         │
│  ┌──────────────────────────┐ │
│  │                          │ │
│  │      [PERSONAJE]         │ │
│  │      en batalla          │ │
│  │                          │ │
│  └──────────────────────────┘ │
│  Formato: BMP, Fondo: Magenta │
└────────────────────────────────┘
```

### Total de Archivos: 11
- 10 walking sprites (movimiento)
- 1 battle sprite (batalla)

---

## 🎯 Checklist por Documento

### Ya leí...
- [ ] `EMPIEZA_AQUI.md` - Inicio rápido
- [ ] `COMO_USAR.md` - Tutorial completo
- [ ] `EXPLICACION_VISUAL.md` - Guía visual
- [ ] `GUIA_SPRITES_PERSONALIZADOS.md` - Especificaciones
- [ ] `README_SPRITES.md` - Resumen general
- [ ] `RESUMEN_COMPLETO.md` - Resumen ejecutivo

### Ya hice...
- [ ] Instalé Python y Pillow
- [ ] Generé plantillas con `crear_plantillas_sprite.py`
- [ ] Estudié sprites de Kate/Mark del juego original
- [ ] Dibujé el battle sprite
- [ ] Dibujé los 10 walking sprites
- [ ] Verifiqué con `verificar_sprites.py`
- [ ] Comprimí en ZIP
- [ ] Cargué en el juego
- [ ] ¡Funciona perfectamente! 🎉

---

## 💾 Archivos de Referencia del Juego

Los sprites originales están en:
```
D:\reloaded\Proyecto Reloaded The Last Beta 1.9.3.2 x64\data\char_custom\

Kate_D_strip4.bmp      ← Estudia este para walking sprites
Kate_U_strip4.bmp
Kate_R_strip4.bmp
...
spr_Kate.bmp           ← Estudia este para battle sprite
```

---

## 🌐 Recursos Externos

### Editores de Pixel Art
- **Piskel**: https://www.piskelapp.com/ (online, gratis)
- **GIMP**: https://www.gimp.org/ (descarga, gratis)
- **Aseprite**: https://www.aseprite.org/ (de pago, $19.99)

### Tutoriales y Recursos
- **Paletas de colores**: https://lospec.com/palette-list
- **Tutorial pixel art**: https://blog.studiominiboss.com/pixelart
- **Comunidad pixel art**: https://pixeljoint.com/
- **Python**: https://www.python.org/downloads/

---

## 📞 Ayuda Adicional

Si después de leer la documentación aún tienes dudas:

1. ✅ Revisa `GUIA_SPRITES_PERSONALIZADOS.md` → Problemas Comunes
2. ✅ Ejecuta `verificar_sprites.py` para diagnóstico automático
3. ✅ Compara tus archivos con los de Kate/Mark del juego
4. ✅ Revisa `RESUMEN_COMPLETO.md` → Solución de Problemas

---

## 🎁 Contenido del Kit

Este kit incluye:

✅ 7 archivos de documentación (57+ páginas)
✅ 2 scripts Python automáticos
✅ 2 scripts Windows de un clic
✅ Plantillas con guías visuales
✅ Verificación automática de sprites
✅ Documentación completamente en español
✅ Ejemplos y referencias visuales
✅ Paletas de colores sugeridas
✅ Troubleshooting completo

---

## 🏁 Siguiente Paso

**Si es tu primera vez**: Abre `EMPIEZA_AQUI.md` ahora mismo.

**Si ya sabes qué hacer**: Ejecuta `1_CREAR_PLANTILLAS.bat` y comienza a dibujar.

**Si tienes dudas**: Consulta este índice y ve al documento apropiado.

---

¡Buena suerte creando tu sprite personalizado! 🎨✨

*Última actualización: 2026-12-09*
