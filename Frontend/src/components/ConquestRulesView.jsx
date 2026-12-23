import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { getDataset, getDatasetsVersion, subscribeDatasets } from '../api/store';
import {
  Ban, ChevronRight, Clock3, Info, ShieldAlert, ShieldCheck, Trophy,
} from 'lucide-react';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'ban', label: 'Prohibiciones' },
  { id: 'limit', label: 'Límites por equipo' },
  { id: 'provisional', label: 'Provisionales' },
];

const GROUPS = [
  { id: 'ban', title: 'Prohibiciones', subtitle: 'No se pueden usar en el formato', icon: Ban },
  { id: 'limit', title: 'Límites por equipo', subtitle: 'Se permiten, con restricción de uso', icon: ShieldCheck },
];

const RuleCard = ({ rule }) => (
  <li className="cr-card">
    <span className={`cr-number ${rule.group === 'limit' ? 'cr-number--limit' : ''}`}>
      {String(rule.number).padStart(2, '0')}
    </span>
    <div className="cr-card-body">
      <div className="cr-card-top">
        <h3 className="cr-card-title">{rule.title}</h3>
        <span className="cr-scope">{rule.scope}</span>
        {rule.status === 'provisional' && (
          <span className="cr-badge cr-badge--provisional">
            <Clock3 size={11} aria-hidden="true" />
            Provisional
          </span>
        )}
        {rule.qualifier && <span className="cr-scope">{rule.qualifier}</span>}
      </div>
      <p className="cr-card-text">{rule.text}</p>
    </div>
  </li>
);

const ConquestRulesView = ({ onBack }) => {
  useSyncExternalStore(subscribeDatasets, getDatasetsVersion, getDatasetsVersion);
  const [filter, setFilter] = useState('all');
  const document = getDataset('conquestRules');
  const rules = Array.isArray(document?.rules) ? document.rules : [];

  const counts = useMemo(() => ({
    all: rules.length,
    ban: rules.filter((r) => r.group === 'ban').length,
    limit: rules.filter((r) => r.group === 'limit').length,
    provisional: rules.filter((r) => r.status === 'provisional').length,
  }), [rules]);

  const visible = useMemo(() => {
    if (filter === 'provisional') {
      return rules.filter((r) => r.status === 'provisional');
    }
    if (filter === 'all') return rules;
    return rules.filter((r) => r.group === filter);
  }, [filter, rules]);

  return (
    <div className="min-h-screen app-screen">
      <header className="rx-header">
        <div className="rx-header-inner">
          <button type="button" className="rx-back-button" onClick={onBack} aria-label="Volver">
            <ChevronRight size={20} className="rotate-180" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="rx-title">{document?.title || 'Reglas de Conquistas'}</h1>
            <p className="rx-subtitle">{document?.subtitle || 'Reglamento del formato'}</p>
          </div>
          <span className="cr-header-icon" aria-hidden="true"><Trophy size={20} /></span>
        </div>
      </header>

      <main className="rx-section cr-main">
        <section className="cr-hero">
          <div className="cr-hero-icon" aria-hidden="true"><ShieldAlert size={24} /></div>
          <div className="cr-hero-copy">
            <p className="cr-hero-eyebrow">Formato Conquistas</p>
            <h2>Normativa de equipos y combate</h2>
            <p>{document?.description || 'Reglamento del formato Conquistas.'}</p>
          </div>
          <dl className="cr-stats">
            <div><dt>Prohibiciones</dt><dd>{counts.ban}</dd></div>
            <div><dt>Límites</dt><dd>{counts.limit}</dd></div>
            <div><dt>Provisionales</dt><dd>{counts.provisional}</dd></div>
          </dl>
        </section>

        <nav className="cr-filters" aria-label="Filtrar reglas">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`cr-filter ${filter === item.id ? 'cr-filter--active' : ''}`}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
              <span className="cr-filter-count">{counts[item.id]}</span>
            </button>
          ))}
        </nav>

        {filter === 'all' ? GROUPS.map(({ id, title, subtitle, icon: Icon }) => {
          const items = visible.filter((r) => r.group === id);
          return (
            <section key={id} className="cr-group">
              <div className="cr-group-head">
                <span className="cr-group-icon" aria-hidden="true"><Icon size={16} /></span>
                <div>
                  <h2>{title}</h2>
                  <p>{subtitle}</p>
                </div>
                <span className="cr-group-count">{items.length} reglas</span>
              </div>
              <ol className="cr-list">
                {items.map((rule) => <RuleCard key={rule.id || rule.number} rule={rule} />)}
              </ol>
            </section>
          );
        }) : (
          <section className="cr-group">
            <div className="cr-group-head">
              <span className="cr-group-icon" aria-hidden="true"><ShieldCheck size={16} /></span>
              <div>
                <h2>{FILTERS.find((f) => f.id === filter)?.label}</h2>
                <p>{filter === 'provisional'
                  ? 'Sujetas a revisión o a la implementación oficial'
                  : 'Reglas filtradas del reglamento'}
                </p>
              </div>
              <span className="cr-group-count">{visible.length} reglas</span>
            </div>
            <ol className="cr-list">
              {visible.map((rule) => <RuleCard key={rule.id || rule.number} rule={rule} />)}
            </ol>
          </section>
        )}

        <aside className="cr-note">
          <span className="cr-note-icon" aria-hidden="true"><Info size={18} /></span>
          <div>
            <h3>{document?.notesTitle || 'Sobre las reglas provisionales'}</h3>
            <p>{document?.notes || 'El estado provisional de las reglas se indica junto a cada una.'}</p>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default ConquestRulesView;
