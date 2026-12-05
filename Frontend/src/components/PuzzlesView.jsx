import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, BookOpen, CheckCircle2, ChevronDown, GraduationCap, Gift,
  MapPin, ScrollText, Search, Sparkles,
} from 'lucide-react';
import {
  PUZZLE_SEARCH_INDEX, normalizePuzzleText, puzzleCategories, puzzleStats, puzzles,
} from '../data/puzzles';
import { safeTop } from '../utils/safeArea';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const CATEGORY_INFO = {
  universidad: { icon: GraduationCap, color: 'text-indigo-200', bg: 'bg-indigo-400/15 ring-indigo-300/25' },
  'isla-flecha': { icon: Sparkles, color: 'text-amber-200', bg: 'bg-amber-300/15 ring-amber-300/25' },
};

const PuzzleCard = memo(function PuzzleCard({ puzzle, open, onToggle, onOpenGuide, onOpenQuest }) {
  const info = CATEGORY_INFO[puzzle.category] || CATEGORY_INFO.universidad;
  const Icon = info.icon;
  const questions = puzzle.questions || [];

  return (
    <article
      id={`puzzle-${puzzle.id}`}
      className="premium-card rounded-[24px] border border-white/[0.07] p-4 sm:p-5"
      style={{
        '--card-shadow': '0 18px 44px -24px rgba(129,140,248,0.35), 0 12px 30px -18px rgba(3,8,20,0.85)',
        '--card-shadow-hover': '0 26px 58px -22px rgba(129,140,248,0.5), 0 16px 34px -16px rgba(3,8,20,0.9)',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full text-left"
      >
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${info.bg} ${info.color}`}>
            <Icon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-white">
                  {puzzle.title}
                </h2>
                <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-white/45">
                  <MapPin size={11} className="mt-0.5 shrink-0" />
                  <span className="min-w-0 break-words">{puzzle.location}</span>
                </p>
              </div>
              <span className="pill shrink-0 bg-white/[0.07] px-2.5 py-1 text-[10px] font-bold text-white/65 ring-1 ring-white/10">
                {questions.length} preguntas
              </span>
            </div>

            {puzzle.description && (
              <p className="mt-3 text-[13px] leading-relaxed text-white/70">{puzzle.description}</p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {puzzle.reward && (
                <span className="pill inline-flex max-w-full items-center gap-1.5 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-300/20">
                  <Gift size={11} className="shrink-0" />
                  <span className="min-w-0 break-words">{puzzle.reward}</span>
                </span>
              )}
              <span className="pill inline-flex items-center gap-1.5 bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-white/55 ring-1 ring-white/10">
                {open ? 'Ocultar respuestas' : 'Ver respuestas'}
                <ChevronDown size={12} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
              </span>
            </div>
          </div>
        </div>
      </button>

      {open && (
        <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-4">
          {puzzle.requirement && (
            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200">Requisito</p>
              <p className="mt-1 text-[13px] leading-relaxed text-white/80">{puzzle.requirement}</p>
            </div>
          )}

          {Array.isArray(puzzle.rules) && puzzle.rules.length > 0 && (
            <div className="rounded-2xl border border-white/[0.07] bg-[var(--surface-strong)] px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/45">Reglas</p>
              <ul className="mt-1.5 space-y-1">
                {puzzle.rules.map((rule) => (
                  <li key={rule} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-white/65">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-indigo-300/70" />
                    <span className="min-w-0 break-words">{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ol className="space-y-2.5">
            {questions.map((question, index) => (
              <li
                key={`${puzzle.id}-${index}`}
                className="rounded-2xl border border-white/[0.06] bg-[var(--surface-strong)] p-3"
              >
                <p className="text-[13px] font-semibold leading-snug text-white/90">
                  <span className="mr-1.5 font-mono text-[11px] text-indigo-300">{index + 1}.</span>
                  <span className="break-words">{question.question}</span>
                </p>
                <ul className="mt-2 space-y-1.5">
                  {question.options.map((option, optionIndex) => {
                    const isCorrect = optionIndex + 1 === question.correct;
                    return (
                      <li
                        key={`${puzzle.id}-${index}-${optionIndex}`}
                        className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-[12.5px] leading-snug ${
                          isCorrect
                            ? 'bg-emerald-400/10 text-emerald-50 ring-1 ring-emerald-300/25'
                            : 'text-white/60'
                        }`}
                      >
                        <span className={`mt-px shrink-0 font-mono text-[10px] font-bold ${isCorrect ? 'text-emerald-300' : 'text-white/35'}`}>
                          {LETTERS[optionIndex] || optionIndex + 1})
                        </span>
                        <span className="min-w-0 flex-1 break-words">{option}</span>
                        {isCorrect && <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-300" />}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>

          <div className="flex flex-col gap-2 sm:flex-row">
            {puzzle.guide && typeof onOpenGuide === 'function' && (
              <button
                type="button"
                onClick={() => onOpenGuide(puzzle.guide)}
                className="flex flex-1 items-center justify-between gap-2 rounded-2xl border border-[var(--crimson-dark)] bg-[var(--crimson)]/[0.08] px-3 py-2.5 text-left transition hover:bg-[var(--crimson)]/[0.14] active:scale-[0.99]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <BookOpen size={14} className="shrink-0 text-[var(--crimson)]" />
                  <span className="truncate text-[12px] font-semibold text-white/85">Ver en la guía</span>
                </span>
                <span className="shrink-0 text-[13px] text-[var(--crimson)]">›</span>
              </button>
            )}
            {puzzle.questId && typeof onOpenQuest === 'function' && (
              <button
                type="button"
                onClick={() => onOpenQuest(puzzle.questId)}
                className="flex flex-1 items-center justify-between gap-2 rounded-2xl border border-indigo-300/20 bg-indigo-400/[0.08] px-3 py-2.5 text-left transition hover:bg-indigo-400/[0.14] active:scale-[0.99]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ScrollText size={14} className="shrink-0 text-indigo-300" />
                  <span className="min-w-0 truncate text-[12px] font-semibold text-white/85">
                    Misión {puzzle.questId}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] text-indigo-300">›</span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
});

const PuzzlesView = ({ onBack, onOpenGuide, onOpenQuest, target = null }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('todas');
  const [openIds, setOpenIds] = useState(() => new Set());

  useEffect(() => {
    if (!target) return undefined;
    setCategory('todas');
    setSearch('');
    setOpenIds((current) => new Set(current).add(target));
    const timer = window.setTimeout(() => {
      document.getElementById(`puzzle-${target}`)?.scrollIntoView({ block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [target]);

  const filters = useMemo(() => {
    const counts = new Map();
    for (const entry of PUZZLE_SEARCH_INDEX) {
      counts.set(entry.puzzle.category, (counts.get(entry.puzzle.category) || 0) + 1);
    }
    return [
      { key: 'todas', label: 'Todos', count: PUZZLE_SEARCH_INDEX.length },
      ...puzzleCategories.map((item) => ({
        key: item.key,
        label: item.label,
        count: counts.get(item.key) || 0,
        icon: CATEGORY_INFO[item.key]?.icon,
      })),
    ];
  }, []);

  const filtered = useMemo(() => {
    const q = normalizePuzzleText(search);
    return PUZZLE_SEARCH_INDEX
      .filter((entry) => category === 'todas' || entry.puzzle.category === category)
      .filter((entry) => !q || entry.haystack.includes(q))
      .map((entry) => entry.puzzle);
  }, [search, category]);

  const toggle = (id) => {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="mx-auto max-w-6xl px-4 pb-8" style={safeTop(24)}>
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">Puzzles y exámenes</h1>
              <p className="mt-0.5 text-xs font-normal tracking-[0.08em] text-white/50 sm:text-sm">
                Preguntas reales del juego con su respuesta correcta
              </p>
            </div>
          </div>
        </header>

        <div className="mb-5 grid grid-cols-3 gap-2">
          {[
            { label: 'Pruebas', value: puzzleStats.puzzles ?? puzzles.length },
            { label: 'Preguntas', value: puzzleStats.questions ?? 0 },
            { label: 'Universidad', value: puzzleStats.byCategory?.universidad ?? 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-white/[0.07] bg-[var(--surface-strong)] px-3 py-2.5 text-center">
              <p className="text-lg font-semibold tabular-nums text-indigo-200">{item.value}</p>
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">{item.label}</p>
            </div>
          ))}
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" size={18} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar pregunta, respuesta o lugar…"
            className="h-12 w-full rounded-2xl border border-white/10 bg-[var(--surface)] pl-11 pr-4 text-sm text-white placeholder-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition focus:border-indigo-300/40 focus:outline-none focus:ring-2 focus:ring-indigo-400/50"
          />
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {filters.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setCategory(item.key)}
                aria-pressed={category === item.key}
                className={`pill flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold transition ${
                  category === item.key ? 'bg-indigo-300 text-[#0b1220]' : 'bg-white/[0.07] text-white/65 hover:bg-white/10'
                }`}
              >
                {Icon && <Icon size={13} />}
                {item.label} <span className="opacity-60">{item.count}</span>
              </button>
            );
          })}
        </div>

        <div className="mb-5 text-center text-[11px] text-white/45 tabular-nums">
          Mostrando <span className="font-semibold text-indigo-300">{filtered.length}</span> de{' '}
          <span className="font-semibold text-white/70">{puzzles.length}</span> pruebas
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mb-4 text-5xl">🔍</div>
            <div className="text-sm text-white/60">No se encontraron preguntas</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:gap-4">
            {filtered.map((puzzle) => (
              <PuzzleCard
                key={puzzle.id}
                puzzle={puzzle}
                open={openIds.has(puzzle.id)}
                onToggle={() => toggle(puzzle.id)}
                onOpenGuide={onOpenGuide}
                onOpenQuest={onOpenQuest}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PuzzlesView;
