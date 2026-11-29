import React, { useState } from 'react';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { moves, moveCategories } from '../data/moves';
import { typeTranslations } from '../data/typeMeta';
import { safeTop } from '../utils/safeArea';

const categoryNames = {
  MO: 'Máquinas Ocultas',
  MT: 'Máquinas Técnicas',
  DT: 'Discos Técnicos',
  TM_TUTOR: 'Tutores',
};

const MovesView = ({ onBack, onOpenMove }) => {
  const [selectedCategory, setSelectedCategory] = useState('MT');

  const currentMoves = moves[selectedCategory] || [];

  return (
    <div className="min-h-screen app-screen pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="container mx-auto px-4 pb-8 max-w-6xl" style={safeTop(32)}>
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={onBack}
            aria-label="Volver"
            className="w-10 h-10 rounded-full glass-effect flex items-center justify-center text-white hover:bg-white/10 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Movimientos</h1>
            <p className="text-white/60">Base de datos completa de movimientos</p>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          {moveCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`cyber-panel cyber-panel--interactive p-4 text-left ${
                selectedCategory === cat
                  ? 'cyber-panel--active text-[var(--crimson)]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <div className="text-sm font-bold uppercase tracking-[0.06em]">{categoryNames[cat]}</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                {moves[cat].length} movimientos
              </div>
            </button>
          ))}
        </div>

        {/* Moves List */}
        <div className="cyber-panel p-6">
          <div className="space-y-2">
            {currentMoves.map((move) => (
              <button
                key={move.id}
                type="button"
                onClick={() => onOpenMove(move)}
                className="glass-effect deferred-card w-full rounded-xl p-4 flex items-center justify-between hover:bg-white/5 active:scale-[0.99] transition-all text-left"
                style={{ '--deferred-height': '78px' }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 text-left">
                    <span className="text-sm font-bold text-purple-400">{move.id}</span>
                  </div>
                  <div className="text-left">
                    <div className="font-semibold text-white">{move.name}</div>
                    {move.type && (
                      <div className="text-xs text-white/60 capitalize">{typeTranslations[move.type] || move.type} • {move.category}</div>
                    )}
                  </div>
                </div>
                <ChevronRight size={20} className="text-white/60 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MovesView;
