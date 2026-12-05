import { getDataset } from '../api/store';

const raw = getDataset('quests');

// Enlaces a la guía offline. La numeración Q de la wiki no coincide con los IDs
// del juego, así que el emparejamiento se hace por título y se guarda de forma
// explícita. Solo se enlazan misiones con un apartado real en la guía.
const GUIDE_CROSSWALK = {
  Q010: { chapterId: 'iceberg', sectionId: 'busqueda-de-paquetes' },
  Q040: { chapterId: 'sinnoh-helio', sectionId: 'laboratorio-voltio' },
  Q041: { chapterId: 'sinnoh-liga', sectionId: 'liga-pokemon-sinnoh' },
  Q042: { chapterId: 'teselia', sectionId: 'reto-de-treto' },
  Q055: { chapterId: 'islas-cometa', sectionId: 'q053-salvajes-llanos' },
  Q056: { chapterId: 'islas-cometa', sectionId: 'q056-salvajes-nebulosa' },
  Q057: { chapterId: 'islas-cometa', sectionId: 'q058-salvajes-supernova' },
  Q058: { chapterId: 'islas-cometa', sectionId: 'q061-salvajes-espiritu' },
  Q059: { chapterId: 'islas-cometa', sectionId: 'q052-pendientes-star' },
  Q060: { chapterId: 'islas-cometa', sectionId: 'q055-vasijas-ancestrales' },
  Q061: { chapterId: 'islas-cometa', sectionId: 'q057-pergaminos-secretos' },
  Q062: { chapterId: 'islas-cometa', sectionId: 'q060-anillos-malditos' },
  E013: { chapterId: 'fabula', sectionId: 'instituto-meteorologico' },
  E015: { chapterId: 'psiquica', sectionId: 'biblioteca-antares' },
  E025: { chapterId: 'kanto-tierra', sectionId: 'guarida-rocket' },
  E034: { chapterId: 'hoenn-isla-magmatica', sectionId: 'isla-magmatica' },
  E035: { chapterId: 'hoenn-mente', sectionId: 'guarida-aqua' },
  E043: { chapterId: 'sinnoh-halley', sectionId: 'isla-halley' },
  E051: { chapterId: 'teselia-frente', sectionId: 'blanco-veraz' },
  E054: { chapterId: 'kalos', sectionId: 'pokemon-frontera' },
  F001: { chapterId: 'secuoya', sectionId: 'pokemon-race' },
};

export const quests = (Array.isArray(raw.quests) ? raw.quests : []).map((quest) => ({
  ...quest,
  guide: GUIDE_CROSSWALK[quest.id] ? { ...GUIDE_CROSSWALK[quest.id] } : null,
}));

// Permite que la guía muestre cómo se resuelve una misión cuando el usuario
// llega a su apartado mediante el botón «Ver en la guía».
export const questsByGuideSection = new Map(
  quests
    .filter((quest) => quest.guide)
    .map((quest) => [`${quest.guide.chapterId}/${quest.guide.sectionId}`, quest]),
);
export const questStats = raw.stats || {};
export const questGroups = raw.groups || [];

export const normalizeQuestText = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

// 144 misiones: el texto de búsqueda se normaliza una sola vez al cargar.
export const QUEST_SEARCH_INDEX = quests.map((quest) => ({
  quest,
  group: quest.group,
  haystack: [
    quest.id,
    quest.title,
    quest.description,
    quest.resolution,
    ...quest.objectives.map((objective) => objective.text),
  ].map(normalizeQuestText).filter(Boolean).join(' '),
}));
