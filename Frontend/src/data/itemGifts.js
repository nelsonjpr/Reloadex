// GENERADO por scripts/buildItemGifts.mjs. No editar a mano.
import { getDataset } from '../api/store';

const raw = getDataset('itemGifts');

export const itemGifts = raw.gifts;

export const giftsByItemId = itemGifts.reduce((map, gift) => {
  const list = map.get(gift.itemId) || [];
  list.push(gift);
  map.set(gift.itemId, list);
  return map;
}, new Map());
