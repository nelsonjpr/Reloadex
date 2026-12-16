// Relaciones documentadas por la guía comunitaria de objetos de Reloaded.
// La wiki no publica una probabilidad para la mayoría; no inferimos ninguna.
import { objectLocations } from './objectLocations';
import { pokemonData } from './pokemon';

const wikiRows = [
  ['Tabla Cielo', ['Doduo', 'Dodrio']], ['Tabla Fuego', ['Ponyta', 'Rapidash']],
  ['Tabla Duende', ['Marill']], ['Tabla Oscura', ['Murkrow']],
  ['Tabla Bicho', ['Kricketot', 'Kricketune']], ['Tabla Fuerte', ['Croagunk', 'Toxicroak']],
  ['Tabla Común', ['Slakoth', 'Vigoroth']], ['Tabla Mental', ['Meditite', 'Medicham', 'Código Cero']],
  ['Tabla Acero', ['Aron', 'Lairon']], ['Tabla Terror', ['Shuppet', 'Banette']],
  ['Tabla Pétrea', ['Onix']], ['Tabla Tóxica', ['Ekans', 'Arbok']],
  ['Tabla Linfa', ['Finneon', 'Lumineon']], ['Tabla Pradal', ['Oddish', 'Gloom', 'Sunkern']],
  ['Tabla Draco', ['Bagon']], ['Tabla Trueno', ['Pachirisu']],
  ['Tabla Helada', ['Snover', 'Abomasnow']], ['Tabla Terrax', ['Phanpy', 'Donphan']],
  ['Tabla Prohibida', ['Unown']],
  ['Polvo Plata', ['Caterpie', 'Metapod', 'Wurmple', 'Burmy', 'Sewaddle', 'Swadloon', 'Larvesta', 'Scatterbug', 'Spewpa', 'Cutiefly']],
  ['Agua Mística', ['Goldeen', 'Seaking']], ['Carbón', ['Torkoal', 'Komala']],
  ['Semilla Milagro', ['Sunkern', 'Cherubi', 'Maractus']], ['Banda Focus', ['Hariyama']],
  ['Bola Eon', ['Eevee']], ['Bola Luminosa', ['Pikachu']], ['Bola Aural', ['Riolu']],
  ['Lodo Negro', ['Croagunk']], ['Pañuelo Seda', ['Stufful', 'Buneary']],
  ['Gafas de Sol', ['Sandile', 'Krokorok']], ['Pico Afilado', ['Spearow', 'Pikipek']],
  ['Refleluz', ['Golett']], ['Restos', ['Dratector', 'Snorlax']],
  ['Varita Mágica', ['Clefairy']], ['Bola Acuática', ['Panpour']],
  ['Bola Hierba', ['Pansage']], ['Bola Ardiente', ['Pansear']],
  ['Ceniza Sagrada', ['Ho-Oh']], ['Hierba Blanca', ['Gothita', 'Gardevoir']],
  ['Miel', ['Combee', 'Cutiefly']], ['Flauta Negra', ['Sableye']], ['Flauta Blanca', ['Swanna']],
  ['Pepita', ['Meowth', 'Persian']], ['Seta Grande', ['Paras', 'Parasect']],
  ['Miniseta', ['Paras', 'Foongus']], ['Hueso Raro', ['Cubone']],
  ['Zafiro', ['Kyogre']], ['Rubí', ['Groudon']], ['Esmeralda', ['Rayquaza']],
  ['Maxipepita', ['Meowth', 'Persian', 'Trubbish', 'Garbodor']],
  ['Sarta Perlas', ['Clamperl']], ['Seta Aromática', ['Paras', 'Parasect', 'Foongus', 'Amoonguss']],
  ['Frag. Cometa', ['Clefairy', 'Lunatone', 'Solrock']],
  ['Mejora', ['Pawniard']], ['Protector', ['Rhyhorn', 'Rhydon']],
  ['Colmillo Agudo', ['Gligar']], ['Pesas', ['Timburr', 'Gurdurr']],
  ['Corona Hipnótica', ['Inkay']],
  ['Baya Zreza', ['Minccino', 'Cinccino', 'Mankey', 'Primeape', 'Whismur', 'Loudred']],
  ['Baya Meloc', ['Poochyena', 'Gulpin', 'Swalot', 'Venipede', 'Whirlipede', 'Scolipede', 'Stunky', 'Skuntank']],
  ['Baya Safre', ['Vulpix', 'Grimer', 'Numel', 'Camerupt', 'Darumaka', 'Darmanitan']],
  ['Baya Perasi', ['Swinub', 'Piloswine', 'Cubchoo', 'Beartic']],
  ['Baya Zanama', ['Corsola', 'Skitty']],
  ['Baya Aranja', ['Teddiursa', 'Ursaring', 'Sentret', 'Furret', 'Rattata', 'Raticate', 'Zigzagoon', 'Linoone', 'Bibarel', 'Audino']],
  ['Baya Caquic', ['Slowpoke', 'Slowbro']], ['Baya Wiki', ['Growlithe']],
  ['Baya Guaya', ['Koffing', 'Weezing', 'Zangoose', 'Seviper']],
  ['Baya Pabaya', ['Starly', 'Staravia']], ['Baya Frambu', ['Buneary', 'Sewaddle', 'Swadloon']],
  ['Baya Oram', ['Absol', 'Litwick', 'Lampent']], ['Baya Latano', ['Oddish', 'Gloom']],
  ['Baya Peragu', ['Cacnea', 'Cherubi']], ['Baya Pinia', ['Spinda']],
  ['Baya Grana', ['Luvdisc']], ['Baya Algama', ['Nidoran♀', 'Nidoran♂']],
  ['Baya Ispero', ['Kecleon', 'Scraggy', 'Scrafty']], ['Baya Meluce', ['Jigglypuff']],
  ['Baya Uvav', ['Grimer', 'Muk']], ['Baya Tamate', ['Shroomish', 'Breloom', 'Trubbish', 'Garbodor', 'Relicanth']],
  ['Baya Mais', ['Skarmory', 'Vulpix']], ['Baya Monli', ['Buizel']],
  ['Baya Wikano', ['Bronzor', 'Bronzong']], ['Baya Plama', ['Budew', 'Roselia']],
  ['Baya Sambia', ['Kangaskhan']], ['Baya Rudion', ['Lickitung', 'Yungoos']],
  ['Baya Andano', ['Scyther', 'Bounsweet', 'Steenee']], ['Baya Lichi', ['Slugma', 'Magcargo']],
  ['Baya Gonlan', ['Nidorina', 'Nidorino']], ['Baya Aslac', ['Psyduck', 'Golduck']],
  ['Baya Yapati', ['Terodactyl', 'Meloetta', 'Skarmory']], ['Baya Aricoc', ['Tauros', 'Miltank']],
  ['Baya Zonlan', ['Tyrogue', 'Hitmonlee', 'Hitmonchan', 'Hitmontop']],
  ['Baya Arabol', ['Dratini', 'Dragonair', 'Deino', 'Dhelmise']], ['Baya Enigma', ['Zorua']],
  ['Baya Baya', ['Wattrel']], ['Baya Caoca', ['Rookidee']], ['Baya Pasio', ['Fletchling']],
  ['Baya Tamar', ['Dewpider']], ['Baya Gualot', ['Pidgey']], ['Baya Alcho', ['Hoothoot']],
  ['Baya Pomaro', ['Patrat']], ['Baya Acardo', ['Shinx']], ['Baya Payapa', ['Spinarak']],
  ['Baya Kebia', ['Burmy']], ['Baya Yecana', ['Lotad']], ['Baya Rimoya', ['Pidove']],
  ['Baya Dillo', ['Greavard']], ['Baya Bariba', ['Hatenna']], ['Baya Kouba', ['Ledyba']],
  ['Baya Drasi', ['Exeggcute']], ['Baya Anjiro', ['Goomy']], ['Baya Hibis', ['Purrloin']],
  ['Baya Lagro', ['Wooloo']], ['Baya Chiri', ['Litleo']], ['Baya Jaboca', ['Seedot']],
  ['Baya Magua', ['Wooper']], ['Baya Maranga', ['Smoliv']], ['Baya Biglia', ['Nacli']],
  ['Baya Lupu', ['Impidimp']],
];

const normalize = (value) => String(value || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9♀♂]/g, '');
const itemByName = new Map(objectLocations.map((item) => [normalize(item.name), item]));
itemByName.set(normalize('Tabla Común'), objectLocations.find((item) => normalize(item.name) === normalize('Tabla Neutra')));
itemByName.set(normalize('Baya Baya'), objectLocations.find((item) => normalize(item.name) === normalize('Baya Chilan')));
const pokemonByName = new Map();
for (const pokemon of pokemonData) {
  const key = normalize(pokemon.name || pokemon.displayName);
  if (!pokemonByName.has(key) || pokemon.form === 'base') pokemonByName.set(key, pokemon);
}
pokemonByName.set(normalize('Nidoran♀'), pokemonByName.get(normalize('Nidoran H.')));
pokemonByName.set(normalize('Nidoran♂'), pokemonByName.get(normalize('Nidoran M.')));

const tableNames = new Set(wikiRows.slice(0, 19).map(([name]) => name));
for (const row of wikiRows) {
  if (tableNames.has(row[0]) && !row[1].includes('Arceus')) row[1].push('Arceus');
}

export const pokemonHeldItemRows = wikiRows.flatMap(([itemName, species]) => {
  const item = itemByName.get(normalize(itemName));
  if (!item) return [];
  return species.flatMap((speciesName) => {
    const pokemon = pokemonByName.get(normalize(speciesName));
    return pokemon ? [{ itemId: Number(item.id), itemName: item.name, pokemonId: Number(pokemon.id), pokemonName: pokemon.displayName || pokemon.name }] : [];
  });
});

export const heldPokemonByItemId = pokemonHeldItemRows.reduce((map, row) => {
  const list = map.get(row.itemId) || [];
  if (!list.some((pokemon) => pokemon.pokemonId === row.pokemonId)) list.push(row);
  map.set(row.itemId, list);
  return map;
}, new Map());

export const heldItemsByPokemonId = pokemonHeldItemRows.reduce((map, row) => {
  const list = map.get(row.pokemonId) || [];
  if (!list.some((item) => item.itemId === row.itemId)) list.push(row);
  map.set(row.pokemonId, list);
  return map;
}, new Map());

export const heldItemsSource = 'Wiki comunitaria de Pokémon Reloaded · probabilidades no especificadas salvo que la fuente lo indique';
