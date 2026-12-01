// Coordenadas tomadas de las capturas del mapa del juego enviadas por el usuario.
// ViewBox de referencia: 1280 × 720. Todas estas zonas pertenecen al Mapa 1.
export const pokemonAreaMapLocations = [
  { zone: 'Ruta 1', map: 1, x: 455, y: 221, kind: 'route', path: 'M 420 221 H 495' },
  { zone: 'Ruta 4', map: 1, x: 365, y: 335, kind: 'route', path: 'M 285 265 V 335 H 365 V 300 H 410' },
  { zone: 'Ruta 6', map: 1, x: 286, y: 120, kind: 'route', path: 'M 248 98 V 265 H 285 V 335' },
  { zone: 'Ruta 7', map: 1, x: 365, y: 230, kind: 'route', path: 'M 365 155 V 265 H 285' },
  { zone: 'Ruta 8', map: 1, x: 286, y: 120, kind: 'route', path: 'M 248 98 H 438 V 126 H 500' },
  { zone: 'Cueva Astilla', map: 1, x: 423, y: 98, kind: 'cave', rx: 30, ry: 26 },
  { zone: 'Granja Mu-Mu', map: 1, x: 498, y: 138, kind: 'place', rx: 34, ry: 28 },
  { zone: 'Ruta 9', map: 1, x: 540, y: 145, kind: 'route', path: 'M 500 126 H 624 V 264' },
  { zone: 'Ruta 11', map: 1, x: 667, y: 58, kind: 'route', path: 'M 671 58 V 126 H 806' },
  { zone: 'Central Eléctrica', map: 1, x: 667, y: 58, kind: 'facility', rx: 38, ry: 32 },
  { zone: 'Isla Energía', map: 1, x: 667, y: 58, kind: 'place', rx: 34, ry: 30 },
  { zone: 'Ruta 12', map: 1, x: 665, y: 285, kind: 'route', path: 'M 624 264 H 684 V 330 H 755' },
  // El dataset divide Ruta 2 en norte y sur; las capturas muestran el corredor común.
  { zone: 'Ruta 2 (Norte)', map: 1, x: 510, y: 281, label: 'Ruta 2', kind: 'route', path: 'M 480 296 H 522 V 268 H 555' },
  { zone: 'Ruta 2 (Sur)', map: 1, x: 510, y: 281, label: 'Ruta 2', kind: 'route', path: 'M 480 296 H 522 V 268 H 555' },
  { zone: 'Ciudad Rigel', map: 1, x: 624, y: 264, kind: 'city', rx: 35, ry: 30 },
  // La captura del juego con «Cueva Rocosa» sitúa el cursor en el corredor central-oeste.
  { zone: 'Cueva Rocosa', map: 1, x: 565, y: 355, kind: 'cave', rx: 34, ry: 30 },
  { zone: 'Desierto del Gaara', map: 1, x: 780, y: 250, kind: 'place', rx: 48, ry: 38 },
  { zone: 'Ruta 13', map: 1, x: 906, y: 98, kind: 'route', path: 'M 806 126 H 862 V 174 H 935 V 220 H 992' },
  { zone: 'Carril Bicis', map: 1, x: 935, y: 174, kind: 'route', path: 'M 862 126 H 912 V 174 H 972' },
  { zone: 'Ruta 14', map: 1, x: 1004, y: 320, kind: 'route', path: 'M 935 220 H 1004 V 414' },
  { zone: 'Ciudad Vega', map: 1, x: 982, y: 414, kind: 'city', rx: 42, ry: 34 },
  { zone: 'Ciudad Polar', map: 1, x: 982, y: 414, kind: 'city', rx: 42, ry: 34 },
  { zone: 'Playa Vega', map: 1, x: 974, y: 462, kind: 'place', rx: 40, ry: 30 },
  { zone: 'Cueva MoonLight', map: 1, x: 990, y: 510, kind: 'cave', rx: 34, ry: 28 },
  // Las dos capturas de Ruta 18 sitúan el tramo en el ramal izquierdo del cruce central.
  { zone: 'Ruta 18', map: 1, x: 755, y: 425, kind: 'route', path: 'M 694 366 H 755 V 570' },
  { zone: 'Cueva Metal (Piso Inferior)', map: 1, x: 780, y: 520, label: 'Cueva Metal', kind: 'cave', rx: 38, ry: 34 },
  { zone: 'Cueva Metal (Piso Medio)', map: 1, x: 780, y: 520, label: 'Cueva Metal', kind: 'cave', rx: 38, ry: 34 },
  { zone: 'Cueva Metal (Piso Superior)', map: 1, x: 780, y: 520, label: 'Cueva Metal', kind: 'cave', rx: 38, ry: 34 },
  { zone: 'Ruta 19 (Norte)', map: 1, x: 1004, y: 500, label: 'Ruta 19', kind: 'route', path: 'M 992 414 V 570 H 945' },
  { zone: 'Ruta 19 (Sur)', map: 1, x: 1004, y: 535, label: 'Ruta 19', kind: 'route', path: 'M 992 414 V 570 H 945' },
  { zone: 'Ruta 20', map: 1, x: 945, y: 570, kind: 'route', path: 'M 945 570 H 900 V 590' },
  { zone: 'Pueblo Luna', map: 1, x: 1005, y: 570, kind: 'city', rx: 38, ry: 30 },
  { zone: 'Paraíso Floral', map: 1, x: 900, y: 550, kind: 'place', rx: 42, ry: 32 },
  { zone: 'Ciudad Antares', map: 1, x: 755, y: 570, kind: 'city', rx: 40, ry: 32 },
  { zone: 'Ruta 21', map: 1, x: 806, y: 570, kind: 'route', path: 'M 806 570 H 755' },
  { zone: 'Bosque Místico', map: 1, x: 670, y: 530, kind: 'place', rx: 46, ry: 38 },
  { zone: 'Puerto Luz', map: 1, x: 670, y: 570, kind: 'city', rx: 36, ry: 32 },
  { zone: 'Ruta 22', map: 1, x: 670, y: 570, kind: 'route', path: 'M 755 570 H 670' },
  { zone: 'Ruta 23', map: 1, x: 450, y: 410, kind: 'route', path: 'M 670 570 H 540 V 500 H 410 V 410' },
  { zone: 'Ruta 24', map: 1, x: 285, y: 570, kind: 'route', path: 'M 410 410 H 365 V 335 H 285 V 570' },
  { zone: 'Isla Sol', map: 1, x: 285, y: 570, kind: 'place', rx: 34, ry: 28 },
  { zone: 'Isla Viento', map: 1, x: 285, y: 475, kind: 'place', rx: 34, ry: 28 },
  { zone: 'Isla Calor', map: 1, x: 196, y: 230, kind: 'place', rx: 32, ry: 30 },
  { zone: 'Cueva Ardiente', map: 1, x: 500, y: 450, kind: 'cave', rx: 36, ry: 30 },
  { zone: 'Zona Volcánica', map: 1, x: 465, y: 460, kind: 'place', rx: 44, ry: 34 },
  { zone: 'Ciudad Deneb', map: 1, x: 806, y: 125, kind: 'city', rx: 34, ry: 30 },
  { zone: 'Lago Senn', map: 1, x: 445, y: 140, kind: 'place', rx: 38, ry: 30 },
  { zone: 'Pueblo Valde', map: 1, x: 485, y: 225, kind: 'city', rx: 34, ry: 28 },
  { zone: 'Pueblo Alba', map: 1, x: 405, y: 252, kind: 'city', rx: 34, ry: 28 },
  { zone: 'Bosque Spica', map: 1, x: 480, y: 306, kind: 'place', rx: 46, ry: 38 },
];

export function normalizeMapZone(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
