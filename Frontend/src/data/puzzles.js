import { getDataset } from '../api/store';

const raw = getDataset('puzzles');

export const puzzles = Array.isArray(raw.puzzles) ? raw.puzzles : [];
export const puzzleCategories = Array.isArray(raw.categories) ? raw.categories : [];
export const puzzleStats = raw.stats || { puzzles: puzzles.length, questions: 0, byCategory: {} };

export const normalizePuzzleText = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

// El índice de búsqueda se calcula una sola vez: incluye enunciados y opciones
// para que se pueda buscar directamente una respuesta («Flecha», «Moltres»…).
export const PUZZLE_SEARCH_INDEX = puzzles.map((puzzle) => ({
  puzzle,
  haystack: [
    puzzle.id,
    puzzle.title,
    puzzle.location,
    puzzle.description,
    puzzle.requirement,
    puzzle.reward,
    ...(puzzle.questions || []).flatMap((question) => [question.question, ...question.options]),
    ...(puzzle.rules || []),
  ].map(normalizePuzzleText).filter(Boolean).join(' '),
}));
