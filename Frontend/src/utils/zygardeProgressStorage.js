// Progreso personal de la guía de células: persiste por dispositivo, sin red.
import { getItem, setItem } from './deviceStorage';

export const ZYGARDE_PROGRESS_KEY = 'reloadex:zygarde-cells-collected:v1';

let collectedOrders = new Set();

const normalize = (values) => new Set(
  Array.isArray(values)
    ? values.map(Number).filter((order) => Number.isInteger(order) && order > 0)
    : [],
);

export const loadCollectedCells = () => new Set(collectedOrders);

export async function hydrateCollectedCells() {
  const raw = await getItem(ZYGARDE_PROGRESS_KEY);
  if (raw) {
    try {
      collectedOrders = normalize(JSON.parse(raw));
    } catch {
      collectedOrders = new Set();
    }
  }
  return loadCollectedCells();
}

export function saveCollectedCells(values) {
  collectedOrders = normalize([...values]);
  void setItem(ZYGARDE_PROGRESS_KEY, JSON.stringify([...collectedOrders]));
  return loadCollectedCells();
}
