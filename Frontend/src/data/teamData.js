// GENERADO por scripts/buildTeamData.mjs. No editar a mano.
import { getDataset } from '../api/store';

export const teamPokemon = [];
export let teamDataVersion = '';

function rebuildTeamData() {
  const raw = getDataset('teamData');
  teamPokemon.splice(0, teamPokemon.length, ...(raw.pokemon || []));
  teamDataVersion = raw.version || '';
}

rebuildTeamData();

/** Mantiene el equipo al día tras una edición del admin. */
export function syncTeamData() {
  rebuildTeamData();
}
