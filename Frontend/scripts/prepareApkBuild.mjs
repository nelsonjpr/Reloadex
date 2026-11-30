// AGP 8.13 quiere descargar intellij-core/kotlin-compiler desde Google Maven.
// En redes donde ese host está bloqueado se omiten las tareas de anotaciones y
// lint, pero AGP todavía exige estos typedefs.txt como entrada. Los creamos
// vacíos para que assembleRelease termine sin conexión a Google Maven.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const stubs = [
  path.join(root, 'node_modules', '@capacitor', 'android', 'capacitor', 'build', 'intermediates',
    'annotations_typedef_file', 'release', 'extractReleaseAnnotations', 'typedefs.txt'),
  path.join(root, 'android', 'capacitor-cordova-android-plugins', 'build', 'intermediates',
    'annotations_typedef_file', 'release', 'extractReleaseAnnotations', 'typedefs.txt'),
  path.join(root, 'node_modules', '@capacitor', 'preferences', 'android', 'build', 'intermediates',
    'annotations_typedef_file', 'release', 'extractReleaseAnnotations', 'typedefs.txt'),
];

for (const file of stubs) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '', 'utf8');
}

console.log(`[apk] ${stubs.length} typedefs.txt preparados para el build sin Google Maven`);

// Verificación de assets: el error "index-XXXX.css no encontrado" aparece
// cuando el index.html empaquetado apunta a un CSS que no se copió. Comprobamos
// TODAS las referencias antes de Gradle y dejamos además un alias con el nombre
// del CSS que tenía la versión anterior, por si algún webview guardó esa ruta.
const LEGACY_CSS = 'index-CCgEedb2.css';
const targets = [
  path.join(root, 'dist'),
  path.join(root, 'android', 'app', 'src', 'main', 'assets', 'public'),
];

for (const base of targets) {
  const htmlPath = path.join(base, 'index.html');
  if (!fs.existsSync(htmlPath)) throw new Error(`[apk] Falta ${htmlPath}`);
  const html = fs.readFileSync(htmlPath, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+)"/g)].map((match) => match[1]);
  for (const ref of refs) {
    const file = path.join(base, ref);
    if (!fs.existsSync(file)) throw new Error(`[apk] Falta el asset referenciado: ${ref} (${htmlPath})`);
  }
  const css = refs.find((ref) => ref.endsWith('.css'));
  if (!css) throw new Error(`[apk] index.html sin hoja de estilos (${htmlPath})`);
  fs.copyFileSync(path.join(base, css), path.join(base, 'assets', LEGACY_CSS));
  console.log(`[apk] ${refs.length} assets verificados en ${path.relative(root, base)}; ${LEGACY_CSS} disponible`);
}
