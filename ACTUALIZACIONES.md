# Actualizaciones desde la propia app — Reloadex

La app comprueba el último release de GitHub (`nelsonjpr/Reloadex`) al abrirse. Si
hay versión nueva, muestra enseguida un modal **Actualización disponible** con la
versión destino y las notas breves del manifest. Tiene dos botones:
**Actualizar ahora** y **Actualizar más tarde**. El segundo cierra el aviso, deja
usar la app con normalidad y mantiene abajo el botón de actualización (el aviso no
vuelve a aparecer en esa sesión). El número mostrado en la pantalla sale de `APP_VERSION`
y se actualiza en cuanto el actualizador detecta el último release, sin quedar
atrapado en una versión antigua del bundle. En el código fuente es **1.1.4**.

Tanto el botón inferior como **Actualizar ahora** del modal usan el mismo flujo:
abren una tarjeta opaca sobre todo y la descarga empieza en el acto. La tarjeta muestra:

- el tamaño aproximado de la descarga;
- si corresponde un APK completo o solo los cambios web;
- una barra de progreso real con MB descargados y porcentaje.

El propio botón decide qué descargar:

| Situación | Qué descarga |
| --- | --- |
| El release sube el `versionCode` del APK | El APK firmado entero (cambios nativos) |
| El release solo sube la versión web | Solo los archivos que cambiaron |

La actualización web no reinstala la app: mantiene una copia local de `dist/` en
`/data/data/com.reloadex.pokedex/files/web`, parchea ahí solo los archivos cambiados
y le dice al WebView de Capacitor que cargue desde esa carpeta (`WebView.setServerBasePath`).
Si el ZIP o algún hash falla, se conserva la copia anterior.

Desde la v1.0.3 la tarjeta se monta con un portal sobre `<body>` y usa un `z-index`
muy alto: el footer tiene `backdrop-filter`, que antes atrapaba el modal y lo dejaba
debajo de las tarjetas del inicio. También se corrigió `prune()` en el plugin nativo:
comparaba las rutas desde el subdirectorio recorrido y borraba archivos válidos como
`sprites/normal/100025.gif` antes de verificarlos. Si falta un archivo en la copia
local, el plugin lo recupera desde los assets del APK y vuelve a validar su SHA-256.

En la v1.0.4 se corrigió además el `No se pudo calcular SHA-256`: `copyAssets()` usaba
`AssetManager.list()`, que devuelve vacío tanto para archivos como para rutas que no
existen. Al recuperar un archivo ausente creaba una carpeta con su nombre y luego el
hash intentaba leerla como archivo. Ahora `am.open()` decide si es un archivo real; si
no existe, se informa `Falta el archivo <ruta>` en vez de generar una carpeta falsa.

La v1.0.5 cambia los recursos nativos del icono (`npm run icons:android` genera los PNG
de todos los tamaños con el logo a sangre y fondo `#0b0f1a`, y añade los adaptive icons
`mipmap-anydpi-v26` para que Android 8+ no caiga al robot por defecto ni al blanco del
template) y el buscador de **Objeto equipado** en el creador de equipos: en vez de los
76 objetos equipables según el GML, ofrece los **821 objetos** de `objectLocations.json`
con búsqueda por nombre o ID.

La v1.0.6 elimina el trabajo por fotograma que hundía el scroll en móvil: se fue el
`backdrop-filter`/`backdrop-blur` de tarjetas y modales, el ruido SVG del `body`, las
transiciones de `box-shadow`/`filter` y las animaciones de Framer Motion en listas y en
la portada. Las tarjetas largas usan `content-visibility: auto` (`deferred-card`), el
efecto hover solo se aplica con ratón real y el indicador de scroll compara su estado
antes de llamar a React. El manifest incorpora `nativeVersionCode`, que es el código
del APK que publicó la versión: así una futura actualización solo web no intentará
instalar un APK inexistente.

La v1.0.7 añade el aviso automático al abrir la app. Se fuerza la comprobación del
último release (con caída a la cache de 6 h si falla la red) y se abre un modal con
el título **Actualización disponible**, la versión destino y hasta cinco líneas de
`manifest.notes`. **Actualizar más tarde** guarda la clave de esa versión en
`sessionStorage`, para que el aviso no reaparezca al navegar; **Actualizar ahora**
llama al mismo `applyUpdate(result, onProgress)` de siempre, con su barra, MB y
porcentaje reales.

La v1.0.8 usa el **logo nuevo** como icono de Android: `assets/logo.png` se reemplazó
por el `logo.png` actual y se regeneraron todos los `ic_launcher*` (legacy, round y
adaptive) con `npm run icons:android`. La Pokédex estrena paginación superior con
selector de tamaño de página, vuelve al inicio de la lista al cambiar de página y
solo virtualiza las páginas grandes. Conserva el aviso automático de actualización,
el scroll fluido y el buscador de 821 objetos.

La v1.0.9 actualiza **datos del juego** (`reloadex.json`, stats e índices) desde los
scripts/builds; no cambia el código nativo del APK. Por eso se publica como
**actualización solo web**: el APK instalado sigue siendo el de v1.0.8 (`versionCode 10`)
y la app descargará solo el delta web.

La v1.1 reúne el nuevo inicio modular, la ficha de movimientos, la guía y misiones
actualizadas y el arreglo del número de versión en pantalla. Sigue siendo
**actualización solo web**: el APK instalado continúa siendo el de v1.0.8
(`versionCode 10`, `nativeVersionCode 10` en el manifest).

La v1.1.3 quita el logo del **splash nativo** (el que sale al abrir la app antes
de que cargue la web): los `splash.png` ya solo llevan el fondo cyberpunk rojo/negro
y el splash del sistema (Android 12+) usa icono transparente. El logo queda únicamente
en el centro de la animación roja del splash web (`index.html`), como estaba antes.
Cambia el código nativo, por eso se publica un **APK completo** (`versionCode 15`).

La v1.1.4 adelanta el logo del splash web: se generó `logo-splash.webp` (14 KB
desde el PNG de 1,6 MB) y se **incrusta como data URI dentro de `index.html`**, así
que no hay petición de red ni espera de decodificación; además el splash espera a
que la imagen esté lista antes de desaparecer. Es actualización solo web
(`nativeVersionCode 15`).

## Versiones y firma

La **v1.0** no tenía el actualizador; hubo que instalar manualmente la **v1.1**
(`versionCode 2`) una vez. La versión pública vigente del APK es la **v1.0.8**
(`versionCode 10`, `versionName 1.0.8`) con misma firma. La v1.0.9 y la **v1.1** son
**actualizaciones solo web**: se aplican desde la app sin reinstalar el APK.

Reglas que no se pueden saltar:

- Todo APK nuevo debe ir firmado con el **mismo `reloadex-release.jks`**. Si cambia la
  firma, Android rechaza la actualización ("la app no está instalada").
- Subir `versionCode` en `android/app/build.gradle` en cada APK nuevo.
- Si algún día publicas en Google Play, desactiva esta vía: la política de Play exige
  usar *Play In-App Updates* y prohíbe instalar APKs descargados a mano.

## Publicar la v1.1

```bash
npm run build
# La baseline se toma del manifest v1.0.9 para que el delta sea desde la versión
# que ya tiene el móvil; --set-baseline deja la base lista para la próxima.
node -e "const fs=require('fs');const m=JSON.parse(fs.readFileSync('release/update-manifest-v1.0.9.json'));fs.writeFileSync('tools/update-baseline.json',JSON.stringify({versionCode:m.versionCode,versionName:m.versionName,nativeVersionCode:m.nativeVersionCode,tag:m.tag,files:Object.fromEntries(m.files.map(f=>[f.path,f.sha256]))},null,2)+'\n')"
npm run update:bundle -- --version-code 12 --version-name 1.1 --tag v1.1 \
  --native-version-code 10 \
  --notes "Reloadex 1.1: nuevo inicio, movimientos, guía y misiones al día; versión siempre correcta." --set-baseline
```

Se suben dos assets a la GitHub Release **v1.1**: `update-manifest.json` y
`web-delta-v1.1.zip`. No hay APK nuevo porque no cambió el código nativo.

## Publicar la v1.0.8

```bash
npm run build
npm run update:bundle -- --version-code 10 --version-name 1.0.8 --tag v1.0.8 \
  --native-version-code 10 \
  --notes "Reloadex 1.0.8: icono nuevo con el logo actual y paginación en la Pokédex." --set-baseline
npm run apk:release                # APK firmado con versionCode 10
```

Se suben tres assets a la GitHub Release **v1.0.8**: `Reloadex-v1.0.8.apk`,
`update-manifest.json` y `web-delta-v1.0.8.zip`. La base de deltas se fija en v1.0.8
porque el APK nuevo vuelve a cargar los assets del paquete, incluido el icono nuevo.

## Publicar la v1.0.7 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 9 --version-name 1.0.7 --tag v1.0.7 \
  --native-version-code 9 \
  --notes "Reloadex 1.0.7: aviso automático al abrir la app, cambios breves y opción de actualizar más tarde." --set-baseline
npm run apk:release                # APK firmado con versionCode 9
```

La release **v1.0.7** se publicó solo con `Reloadex-v1.0.7.apk`; el manifest y el
delta se generan ahora desde la base v1.0.6 para la v1.0.8.

## Publicar la v1.0.6 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 8 --version-name 1.0.6 --tag v1.0.6 \
  --native-version-code 8 \
  --notes "Reloadex 1.0.6: scroll más fluido sin blur ni animaciones por frame." --set-baseline
npm run apk:release                # APK firmado con versionCode 8
```

Se subieron tres assets a la GitHub Release **v1.0.6**: `Reloadex-1.0.6.apk`,
`update-manifest.json` y `web-delta-v1.0.6.zip`. La base de deltas se fijó en v1.0.6
porque también cambió el código web del actualizador (`nativeVersionCode`).

## Publicar la v1.0.5 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 7 --version-name 1.0.5 --tag v1.0.5 \
  --notes "Reloadex 1.0.5: icono con el logo a sangre y sin fondo blanco." --set-baseline
npm run apk:release                # APK firmado con versionCode 7
```

El delta se calcula desde la base fijada en v1.0.4 y se suben los tres assets a la
GitHub Release **v1.0.5**: `Reloadex-1.0.5.apk`, `update-manifest.json` y
`web-delta-v1.0.5.zip`.

## Publicar la v1.0.4 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 6 --version-name 1.0.4 --tag v1.0.4 \
  --notes "Reloadex 1.0.4: corregido el error SHA-256 al aplicar actualizaciones web." --set-baseline
npm run apk:release                # APK firmado con versionCode 6
```

## Publicar la v1.0.3 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 5 --version-name 1.0.3 --tag v1.0.3 \
  --notes "Reloadex 1.0.3: 361 caras del truco CARA, paleta de comandos y correcciones del actualizador." --set-baseline
npm run apk:release                # APK firmado con versionCode 5
```

El delta se calcula desde la base fijada en v1.0.2 y se suben los tres assets a la
GitHub Release **v1.0.3**: `Reloadex-1.0.3.apk`, `update-manifest.json` y
`web-delta-v1.0.3.zip`.

## Publicar la v1.0.2 (histórico)

```bash
npm run build
npm run update:bundle -- --version-code 4 --version-name 1.0.2 --tag v1.0.2 \
  --notes "Actualizador con progreso, modal professional y corrección del error EISDIR" --set-baseline
npm run apk:release                # APK firmado con versionCode 4
```

Esto crea en `release/`:

- `update-manifest.json` y `update-manifest-v1.0.2.json`
- `web-delta-v1.0.2.zip` (archivos web cambiados desde v1.0.1)
- `Reloadex-1.0.2.apk` (copia del APK firmado)

Sube a la GitHub Release **v1.0.2** el APK, `update-manifest.json` y el ZIP.
`tools/update-baseline.json` queda fijado en v1.0.2 con `--set-baseline`.

## Publicar versiones posteriores

**Si solo cambian datos / interfaz:** no hace falta recompilar ni subir un APK nuevo.
Mantén el `versionCode` del APK y sube solo el del manifiesto:

```bash
npm run build
npm run update:bundle -- --version-code 11 --version-name 1.0.9 --tag v1.0.9 \
  --native-version-code 10 \
  --notes $'Novedades:\n- Más Pokémon\n- Correcciones'
```

**Si además hay cambios nativos** (Java, permisos, plugins): sube también
`versionCode` en `android/app/build.gradle`, recompila y sube el APK a la release.
Al instalarlo, Capacitor vuelve a usar los assets del paquete y la versión web se
alinea automáticamente con la del APK.

En ambos casos se genera `release/web-delta-v1.0.9.zip` con **únicamente los archivos
que cambiaron desde la base fijada**. Sube a la release:

- `release/update-manifest.json`
- `release/web-delta-v1.0.9.zip`
- el APK (`Reloadex-v1.0.9.apk`) solo si compilaste uno nuevo

**No vuelvas a pasar `--set-baseline`** en actualizaciones web posteriores: la base debe
seguir siendo la última release publicada para que los deltas sean pequeños. La excepción
es una release que también trae APK nuevo (como la v1.0.8), porque el WebView vuelve a
cargar los assets del paquete y la base debe quedar alineada con él.

## Flujo dentro de la app

1. Al abrir la portada se fuerza la consulta a la API de GitHub; si falla la red se
   usa la cache de 6 h. El botón inferior también fuerza la comprobación.
2. Si `versionCode` del manifiesto > versión web aplicada → modal **Actualización
   disponible** con versión y notas breves; **Actualizar más tarde** lo cierra para
   toda la sesión y deja el botón inferior visible.
3. Al pulsar **Actualizar ahora** (en el modal o abajo), la tarjeta muestra el tamaño
   estimado y empieza la descarga. El plugin nativo emite eventos `updateProgress` y
   la barra muestra el avance real.
4. Si el release trae código nativo nuevo, se descarga e instala el APK; si no, se
   aplica el delta, se valida el SHA-256 de cada archivo y la app se recarga sola.
5. Si no hay conexión o GitHub falla, el botón sigue mostrando **Actualizado** para
   no molestar; al pulsarlo se reintenta.

La consulta a GitHub se hace con `CapacitorHttp` (HTTP nativo, incluido en
`@capacitor/core`) porque los assets de GitHub Releases no devuelven cabeceras CORS
y un `fetch` del WebView podría ser bloqueado.

El permiso `REQUEST_INSTALL_PACKAGES` solo se usa cuando el botón decide instalar el
APK completo. En Android 8+ el usuario debe activar una vez "Instalar apps desconocidas";
la app lo lleva directamente a ese ajuste si aún no está concedido.
