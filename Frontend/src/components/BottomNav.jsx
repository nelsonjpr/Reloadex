import React from 'react';
import { Home as HomeIcon, LayoutGrid, Search, Users } from 'lucide-react';

const TABS = [
  { id: 'home', label: 'Inicio', icon: HomeIcon },
  { id: 'pokedex', label: 'Pokédex', icon: Search },
  { id: 'team', label: 'Equipo', icon: Users },
  { id: 'more', label: 'Más', icon: LayoutGrid },
];

const BottomNav = ({ currentView, onTab }) => {
  const activeTab = TABS.some((tab) => tab.id === currentView) ? currentView : 'more';

  return (
    <nav className="rx-bottom-nav" aria-label="Navegación principal">
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={`rx-nav-item${active ? ' rx-nav-item--active' : ''}`}
            onClick={() => onTab(id)}
            aria-current={active ? 'page' : undefined}
            aria-label={label}
          >
            <span className="rx-nav-icon"><Icon size={20} strokeWidth={active ? 2.2 : 1.8} /></span>
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default BottomNav;
