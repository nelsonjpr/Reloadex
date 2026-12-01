# Instrucciones para crear GitHub Release v1.2.0

## ⚠️ Importante
La carpeta `release/` está en `.gitignore`, así que los archivos del bundle OTA NO están en el repositorio. Debes subirlos manualmente al GitHub Release.

## 📦 Archivos generados (en Frontend/release/)

1. **update-manifest.json** (obligatorio)
   - Contiene metadatos de la actualización
   - La app lo descarga primero para saber qué actualizar

2. **web-delta-v1.2.0.zip** (473 KB)
   - Contiene los 37 archivos cambiados desde la web incluida en la APK v1.1.9
   - Es acumulativo: funciona aunque el dispositivo esté en una versión web intermedia
   - Este es el archivo que descargará la app

## 🚀 Pasos para crear el Release

### 1. Ir a GitHub Releases
https://github.com/nelsonjpr/Reloadex/releases/new

### 2. Configurar el Release
- **Tag**: `v1.2.0` (ya está creado y pusheado)
- **Release title**: `v1.2.0 - Rediseño UI/UX compacto y modo claro`
- **Description**: 

```markdown
## ✨ Actualización v1.2.0 - Rediseño UI/UX compacto y modo claro

### 🎨 Cambios principales

- **UI/UX más compacta**: Headers y navegación reducidos 40%
- **Modo claro perfecto**: Todos los textos e iconos legibles (WCAG AA)
- **Movimientos**: Categorías y header compactos
- **Habilidades**: Buscador y contador optimizados
- **Legendarios**: Badges y textos visibles en ambos modos
- **Pokédex**: Scroll automático al inicio al cambiar página
- **TypeFilter**: Grid 5 columnas, iconos 45% más pequeños
- **Home**: Interfaz simplificada

### 📱 ¿Cómo actualizar?

#### Para usuarios con APK 1.1.9 o anterior:
1. Abre la app Reloadex
2. Ve a la pantalla de Inicio (Home)
3. Presiona el botón **"Actualizar"** en la parte inferior
4. Se descargará automáticamente (**solo 450 KB**)
5. La app se reiniciará con los nuevos cambios

**NO necesitas descargar/instalar una nueva APK**

#### Actualización manual (si el botón no funciona):
1. Verifica que tengas internet
2. Cierra y abre la app de nuevo
3. El botón debería aparecer en la pantalla de Inicio

### 📊 Detalles técnicos

- **Versión**: 1.2.0 (código web 26)
- **APK compatible**: 1.1.9 (código 22) o superior; actualización solo web
- **Tipo de actualización**: OTA (Over-The-Air) - solo cambios web
- **Tamaño descarga**: 473 KB (0.46 MB)
- **Archivos modificados**: 37 de 5063
- **Tiempo estimado**: 30 segundos

### 🔧 Cambios detallados

#### UI/UX Compacto
- Headers: `text-4xl` → `text-xl` (60% reducción)
- Botones: `h-10 w-10` → `h-9 w-9`
- Padding: Reducido 20-40% en todas las vistas
- Categorías en Movimientos: `p-4` → `p-2.5`
- Buscadores: `py-4` → `py-2.5`

#### Modo Claro
- Todos los textos usan `var(--text)` (adaptable)
- Iconos shiny/favorito/grito: Colores adaptativos
- Tipos Pokémon: Backgrounds `var(--surface-2)`
- Badges legendarios: Blanco con texto negro
- Contraste WCAG AA en todos los elementos

#### Navegación
- Scroll automático al cambiar página en Pokédex
- Home simplificado (sin botón búsqueda)
- Botones Volver consistentes en todas las vistas

---

**¿Problemas con la actualización?**  
Abre un issue en: https://github.com/nelsonjpr/Reloadex/issues
```

### 3. Subir archivos

Arrastra y suelta estos 2 archivos desde `Frontend/release/`:

- ✅ `update-manifest.json`
- ✅ `web-delta-v1.2.0.zip`

> El nombre debe ser exactamente `update-manifest.json`. Subir solo `update-manifest-v1.2.0.json` no funciona: el actualizador de la APK 1.1.9 solo busca el nombre sin sufijo.

### 4. Marcar como "latest release"

✅ Marca la casilla **"Set as the latest release"**

### 5. Publicar

Presiona **"Publish release"**

## ✅ Verificación

Después de publicar, verifica que el Release esté en:
https://github.com/nelsonjpr/Reloadex/releases/latest

Debe mostrar:
- Tag: v1.2.0
- 2 assets: update-manifest.json y web-delta-v1.2.0.zip

## 🎯 Resultado para usuarios

Una vez publicado el Release:

1. **Verificación automática**: La app consultará GitHub API cada 6 horas
2. **Detección inmediata**: Al abrir la app, verá "Actualización disponible"
3. **Descarga rápida**: Solo 450 KB (vs 50+ MB de APK completa)
4. **Aplicación automática**: Se reinicia con los nuevos cambios
5. **Sin pérdida de datos**: Favoritos, equipos y configuración se mantienen

---

**🎉 Una vez publicado, los usuarios recibirán la actualización automáticamente sin nueva APK**
