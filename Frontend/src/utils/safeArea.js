// Reserva el área segura superior del móvil: barra de estado, recortes de
// pantalla y zona de gestos. En escritorio (inset = 0) deja un margen mínimo.
export const safeTop = (extra = 16) => ({
  paddingTop: `calc(env(safe-area-inset-top, 0px) + ${extra}px)`,
});

// La barra inferior del sistema (botones Atrás/Inicio/Recientes o gestos)
// puede dibujarse encima del WebView. Capacitor 8 publica el inset en la
// variable --safe-area-inset-bottom; env() es el respaldo para PWA/navegador.
// `max()` evita que un valor a 0 deje los botones de la app bajo la barra.
export const safeBottom = (extra = 24) => ({
  paddingBottom: `calc(max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px)) + ${extra}px)`,
});
