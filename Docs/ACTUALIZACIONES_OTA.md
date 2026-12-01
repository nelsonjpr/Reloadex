# Sistema de Actualizaciones OTA (Over-The-Air) - Reloadex

## 📦 Versión Actual: 1.2.0

## ¿Qué es una actualización OTA?

Las actualizaciones OTA permiten actualizar el contenido de la app **sin necesidad de generar y distribuir una nueva APK**. Los usuarios descargan solo los cambios desde el servidor web.

## 🎯 Cuándo usar actualizaciones OTA vs APK

### ✅ Actualización OTA (Solo web)
Usar cuando cambias:
- **UI/UX**: Diseño, estilos, colores, layouts
- **Contenido**: Textos, imágenes, datos JSON
- **Lógica**: Componentes React, funciones JavaScript
- **Correcciones**: Bugs que no requieren cambios nativos

**Ventajas:**
- ✨ Instantáneo (minutos en lugar de horas)
- 📦 No requiere rebuild de APK
- 🚀 No requiere reaprobación de Play Store
- 💾 Usuarios descargan ~2-5 MB en lugar de 50+ MB
- ⚡ Se actualiza automáticamente al abrir la app

### 🔄 Nueva APK completa
Usar cuando cambias:
- **Código nativo Android**: MainActivity.java, build.gradle
- **Capacitor plugins**: Nuevos plugins o actualizaciones
- **Permisos**: android/app/src/main/AndroidManifest.xml
- **Configuración nativa**: capacitor.config.json (algunos cambios)
- **Versión de Capacitor**: Actualizaciones mayores

## 📝 Cómo funciona

### 1. Archivo `update.json`
```json
{
  "version": "1.2.0",
  "build": "120",
  "minAppVersion": "1.0.0",
  "updateType": "live",
  "updateUrl": "https://reloadex.vercel.app",
  "releaseDate": "2024-11-30",
  "forceUpdate": false,
  "mandatory": false
}
```

**Campos importantes:**
- `version`: Versión web actual
- `minAppVersion`: APK mínima compatible
- `updateType`: "live" para OTA, "apk" para forzar descarga de nueva APK
- `updateUrl`: URL de Vercel donde está desplegada la app
- `forceUpdate`: Si es true, obliga al usuario a actualizar
- `mandatory`: Si es true, bloquea la app hasta actualizar

### 2. Flujo de actualización

```
Usuario abre app
     ↓
App verifica update.json en Vercel
     ↓
Compara versión local vs remota
     ↓
¿Hay actualización?
     ↓
Sí → Descarga cambios en background
     ↓
Aplica cambios en próximo reinicio
```

### 3. Implementación en código

La app debe verificar actualizaciones al iniciar:

```javascript
// En App.jsx o componente principal
useEffect(() => {
  checkForUpdates();
}, []);

async function checkForUpdates() {
  try {
    const response = await fetch('https://reloadex.vercel.app/update.json');
    const updateInfo = await response.json();
    
    if (isNewerVersion(updateInfo.version, currentVersion)) {
      // Mostrar notificación de actualización disponible
      // Si forceUpdate === true, bloquear hasta actualizar
    }
  } catch (error) {
    console.log('No se pudo verificar actualizaciones');
  }
}
```

## 🚀 Proceso completo de actualización v1.2.0

### ✅ Ya realizado:

1. **Cambios en código**
   - ✅ Componentes actualizados (UI más compacta)
   - ✅ Modo claro completamente funcional
   - ✅ Mejoras en UX y navegación

2. **Actualización de versión**
   - ✅ package.json: 1.1.9 → 1.2.0

3. **Archivos de configuración**
   - ✅ Creado `public/update.json`
   - ✅ Actualizado `public/manifest.webmanifest`

4. **Git y despliegue**
   - ✅ Commit con changelog detallado
   - ✅ Push a GitHub
   - ✅ Vercel desplegará automáticamente

### 🔄 Próximos pasos (automáticos):

5. **Vercel despliega** (~2-5 minutos)
   - Build de la app con Vite
   - Deploy a CDN global
   - URL actualizada: https://reloadex.vercel.app

6. **Usuarios reciben actualización**
   - Al abrir la app, verifica update.json
   - Descarga cambios (~2-5 MB)
   - Aplica al reiniciar la app
   - Total: ~1 minuto por usuario

## 📊 Comparación de tiempos

| Método | Tiempo total | Descarga usuario | Distribución |
|--------|--------------|------------------|--------------|
| **OTA v1.2.0** | 5-10 min | 2-5 MB (~30 seg) | Inmediata |
| **Nueva APK** | 2-4 horas | 50-80 MB (~5 min) | Play Store review |

## 🎨 Cambios incluidos en v1.2.0

### UI/UX Compacto
- Headers reducidos 40% (text-4xl → text-xl)
- Botones más pequeños (h-10 → h-9)
- Categorías compactas en Movimientos
- Buscadores optimizados
- TypeFilter: 5 columnas, iconos 45% más pequeños

### Modo Claro
- Todos los textos legibles (WCAG AA)
- Iconos visibles (shiny, favorito, grito)
- Badges adaptativos (var(--text))
- Tipos de Pokémon con colores dinámicos
- Legendarios con badges blancos/texto negro

### Navegación
- Scroll automático al cambiar página en Pokédex
- Home simplificado (sin botón búsqueda)
- Botones Volver consistentes en todas las vistas

## 🔧 Para desarrolladores

### Crear nueva actualización OTA:

```bash
# 1. Hacer cambios en código
# 2. Actualizar versión en package.json
npm version patch  # 1.2.0 → 1.2.1
npm version minor  # 1.2.0 → 1.3.0
npm version major  # 1.2.0 → 2.0.0

# 3. Actualizar update.json con nueva versión y changelog

# 4. Commit y push
git add -A
git commit -m "v1.2.1 - Descripción de cambios"
git push origin main

# 5. Vercel despliega automáticamente
# 6. ¡Listo! Los usuarios recibirán la actualización
```

### Verificar despliegue:

1. **Vercel Dashboard**: https://vercel.com/dashboard
2. **URL en vivo**: https://reloadex.vercel.app
3. **Verificar update.json**: https://reloadex.vercel.app/update.json

## ⚠️ Notas importantes

1. **Cache de navegador**: Puede tardar unos minutos en propagarse
2. **Service Workers**: Puede requerir cierre forzado de la app
3. **Testing**: Siempre probar en dispositivo real antes de publicar
4. **Rollback**: Si algo falla, puedes revertir el commit y hacer push

## 🎯 Resultado esperado

Los usuarios con APK 1.1.9 (o cualquier 1.x) verán:
- ✅ Actualización disponible v1.2.0
- ✅ Descarga ~2-5 MB
- ✅ Aplicación al reiniciar
- ✅ Nueva UI compacta
- ✅ Modo claro funcional
- ✅ Todas las mejoras de navegación

**Sin necesidad de:**
- ❌ Descargar nueva APK (50+ MB)
- ❌ Desinstalar app anterior
- ❌ Esperar aprobación Play Store
- ❌ Perder datos locales

---

**Versión del documento**: 1.0  
**Fecha**: 30 de noviembre de 2024  
**Autor**: Sistema de actualización Reloadex
