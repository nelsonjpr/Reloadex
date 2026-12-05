// Genera el catálogo de puzzles de Pokémon Reloaded a partir del texto real
// del juego 1.9.3 y de las respuestas correctas de sus scripts.
//
// Las preguntas y opciones se leen SIEMPRE de `data/text/es/txt_exam.dll`; las
// claves de `puzzleAnswerKeys.json` solo indican qué línea del juego es la
// pregunta, cuáles son las opciones y cuál es la respuesta correcta. Así el
// texto visible no se duplica ni se inventa.
//
// Uso:
//   node scripts/buildPuzzles.mjs
//   RELOADED_GAME="D:/otra/ruta" node scripts/buildPuzzles.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '..');
const REPO = path.resolve(FRONTEND, '..');

const GAME_ROOT = process.env.RELOADED_GAME
  || 'D:/Juegos/Proyecto Reloaded The Last Beta 1.9.3 Full';
const KEYS_PATH = path.join(HERE, 'puzzleAnswerKeys.json');
const keys = JSON.parse(fs.readFileSync(KEYS_PATH, 'utf8'));

const lines = decodeFile(path.join(GAME_ROOT, 'data', 'text', 'es', keys.textFile));
if (lines.length !== keys.expectedLines) {
  throw new Error(
    `${keys.textFile}: se esperaban ${keys.expectedLines} líneas y hay ${lines.length}. ` +
    'Revisa que la versión del juego sea la 1.9.3.',
  );
}

const text = (id) => {
  const value = lines[Number(id) - 1];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Falta el texto ${id} de ${keys.textFile}`);
  }
  return value.trim();
};

// Las seis pruebas de la Universidad comparten normas y funcionamiento:
// 20 preguntas tipo test con una sola respuesta correcta (A–D), hay que sacar
// un 10 (acertar las 20) y se desbloquea el nivel siguiente. La nota se mide
// sobre 10 aunque cada acierto suma 0,5.
const UNIVERSIDAD = 'Universidad Pokémon de Isla Júpiter';
const EXAM_META = {
  acceso: {
    title: 'Examen de acceso',
    order: 1,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 01`,
    reward: 'Honor Ball',
    requirement: 'Acertar las 20 preguntas (nota 10) para desbloquear el examen de grado D.',
  },
  d: {
    title: 'Examen de grado D',
    order: 2,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 02`,
    reward: 'Max. Revivir',
    requirement: 'Acertar las 20 preguntas (nota 10) para desbloquear el examen de grado C.',
  },
  c: {
    title: 'Examen de grado C',
    order: 3,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 03`,
    reward: 'Ceniza Sagrada',
    requirement: 'Acertar las 20 preguntas (nota 10) para desbloquear el examen de grado B.',
  },
  b: {
    title: 'Examen de grado B',
    order: 4,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 04`,
    reward: 'Flor Glacidea',
    requirement: 'Acertar las 20 preguntas (nota 10) para desbloquear el examen de grado A.',
  },
  a: {
    title: 'Examen de grado A',
    order: 5,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 05`,
    reward: 'MT20',
    requirement: 'Acertar las 20 preguntas (nota 10) para desbloquear el examen de grado S.',
  },
  s: {
    title: 'Examen de grado S',
    order: 6,
    location: `Recepción de la ${UNIVERSIDAD} · Aula 06`,
    reward: 'Flauta Azur',
    requirement: 'Acertar las 20 preguntas (nota 10) para completar los exámenes de la universidad.',
  },
};

const readQuestions = (rows) => rows.map(([questionId, ...rest]) => {
  const correct = rest[rest.length - 1];
  const optionIds = rest.slice(0, -1);
  return {
    question: text(questionId),
    options: optionIds.map(text),
    correct,
  };
});

const quizPuzzles = keys.exams.map((exam) => {
  const meta = EXAM_META[exam.key];
  if (!meta) throw new Error(`Sin metadatos para el examen ${exam.key}`);
  return {
    id: `universidad-${exam.key}`,
    kind: 'quiz',
    category: 'universidad',
    title: meta.title,
    location: meta.location,
    description:
      'Prueba de la Universidad Pokémon: 20 preguntas tipo test con una sola respuesta correcta (A–D). '
      + 'Las preguntas tratan sobre la Región Star salvo que se indique lo contrario.',
    requirement: meta.requirement,
    reward: meta.reward,
    rules: [
      'Hay que hablar con la recepcionista de la entrada para apuntarse.',
      'Es obligatorio guardar la partida antes de empezar el examen.',
      'No se puede copiar: si el examinador te pilla, te pone un cero.',
      'Cada acierto suma 0,5; la nota final se calcula sobre 10.',
    ],
    questId: 'F005',
    order: meta.order,
    questions: readQuestions(exam.rows),
  };
});

const flecha = keys.quizzes.find((quiz) => quiz.key === 'isla-flecha-doctor-kaerf');
if (!flecha) throw new Error('Faltan las respuestas del cuestionario de Isla Flecha');

const puzzles = [
  ...quizPuzzles,
  {
    id: 'isla-flecha-doctor-kaerf',
    kind: 'quiz',
    category: 'isla-flecha',
    title: 'Cuestionario del Doctor Kaerf',
    location: 'Isla Flecha · Laboratorio Jungla (último sótano)',
    description:
      'El Doctor Kaerf pone a prueba lo que has aprendido sobre el laboratorio y Mewtwo. '
      + 'Las respuestas están repartidas entre los científicos del laboratorio y los diarios que hay por las salas.',
    requirement: 'Acertar las 8 preguntas. Si fallas una, tendrás que volver a intentarlo.',
    reward: 'La explicación del origen de Mewtwo y la pista sobre la Partícula Vital.',
    questId: 'E021',
    guide: { chapterId: 'kanto-jungla', sectionId: 'laboratorio-jungla' },
    order: 1,
    questions: readQuestions(flecha.rows),
  },
];

const countBy = (key) => puzzles.reduce((acc, puzzle) => {
  acc[puzzle[key]] = (acc[puzzle[key]] || 0) + 1;
  return acc;
}, {});

const questions = puzzles.reduce((total, puzzle) => total + (puzzle.questions?.length || 0), 0);
const document = {
  version: 1,
  source:
    'txt_exam.dll de Pokémon Reloaded 1.9.3 y lógica de los scripts ControlUniExam* y DoctorKaerfHabla',
  stats: {
    puzzles: puzzles.length,
    questions,
    byCategory: countBy('category'),
  },
  categories: [
    { key: 'universidad', label: 'Universidad Pokémon' },
    { key: 'isla-flecha', label: 'Isla Flecha' },
  ],
  puzzles,
};

const json = `${JSON.stringify(document, null, 2)}\n`;
const destinations = [
  path.join(FRONTEND, 'src', 'data', 'puzzles.json'),
  path.join(REPO, 'Backend', 'data', 'puzzles.json'),
];
for (const destination of destinations) {
  fs.writeFileSync(destination, json, 'utf8');
  console.log(`[puzzles] ${path.relative(REPO, destination)}`);
}
console.log(`[puzzles] ${puzzles.length} puzzles · ${questions} preguntas`);
