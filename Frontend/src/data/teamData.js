// GENERADO por scripts/buildTeamData.mjs. No editar a mano.
import { getDataset } from '../api/store';

const raw = getDataset('teamData');

export const teamPokemon = raw.pokemon;
export const teamDataVersion = raw.version;
