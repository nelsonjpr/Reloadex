// Grupos de formas reales derivados de la Pokédex de Pokémon Reloaded.
// Los IDs sintéticos de mega/gigamax siguen viniendo de `variants`.
import { getDataset } from '../api/store';

const formGroups = getDataset('formGroups');

const idToForms = new Map();
for (const [base, forms] of Object.entries(formGroups)) {
  for (const form of forms) {
    if (!idToForms.has(Number(form.id))) idToForms.set(Number(form.id), { base: Number(base), forms });
  }
}

export const getFormGroup = (id) => idToForms.get(Number(id))?.forms || null;
