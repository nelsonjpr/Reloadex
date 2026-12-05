import { useSyncExternalStore } from 'react';
import { getDatasetsVersion, subscribeDatasets } from './store';

/**
 * Recalcula el componente cuando el store reemplaza datasets.
 *
 * La app arranca con los snapshots del paquete y refresca la API en segundo
 * plano. Sin esta suscripción, un `useMemo` que leyó `getDataset()` durante el
 * primer render se queda con la copia antigua (por ejemplo, sin `mapLocations`).
 */
export function useDatasetsVersion() {
  return useSyncExternalStore(subscribeDatasets, getDatasetsVersion, getDatasetsVersion);
}
