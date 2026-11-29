// GENERADO por scripts/buildEquippableItems.mjs. No editar a mano.
import { getDataset } from '../api/store';

const raw = getDataset('equippableItems');

export const equippableItems = raw.items;
