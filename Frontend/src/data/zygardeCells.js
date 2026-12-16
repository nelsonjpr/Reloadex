// Guía de ubicaciones de las 166 células de Zygarde en Gran Isla Estelar.
// Se conserva el orden de la guía; cellId conserva el código F3, sin prometer
// que este recorrido sea el más rápido para obtenerlas.
// Fuente: Wiki Pokémon Reloaded, "Ubicación de las células de Zygarde".
const rows = `
54|Pueblo Alba|Dentro de la casa de tu Rival, a la derecha.
31|Ruta 1|Bajando, entre unos árboles.
32|Lago Senn|Dando la vuelta usando Surf hacia la derecha.
33|Ruta 2|Por la derecha y bajando al sur, al final del camino de árboles.
36|Ruta 2|Sección oeste, a la derecha de la casa de descanso, entre la hierba.
160|Lago Senn|Sección norte, a la izquierda tras cruzar el puente.
35|Ruta 2|Sección que conecta con Ciudad Sirio; abajo a la izquierda, usando Surf o entrando desde Ciudad Sirio.
34|Ruta 2|Sección más al sur, entre los árboles detrás de la Chica Alice.
37|Bosque Spica|Parte de arriba, entre unos árboles.
38|Ruta 3|Justo a la derecha del estanque, en la hierba.
39|Ruta 3|Cerca de la Facultad de Combate, abajo y a la izquierda.
43|Ciudad Spica|Casa a la derecha de los Neurólogos, sobre el lavaplatos.
44|Ruta 4|Cerca de Ciudad Spica, en la esquina superior derecha.
45|Ruta 4|Zona más al oeste, entre unos árboles.
48|Ruta 4|Parte de la playa, a la derecha cerca de unos entrenadores.
49|Ruta 4|Detrás de la casa del pescador.
46|Ruta 4|Parte de la playa, usando Surf hacia la izquierda.
47|Ruta 4|En la arena de la playa, al sur de Ciudad Spica.
50|Ruta 5|Parte sur, cerca de donde estaba el inicial.
51|Ruta 5|Parte sureste, entre unos árboles.
52|Ruta 5|Parte este que conecta con Pueblo Alba, entre árboles y la pared de roca.
55|Ruta 6|A la izquierda de Pueblo Talo, en la hierba alta a la derecha.
58|Ruta 6|Debajo de Ciudad Naos, entre los relieves de tierra.
162|Ruta 7|Zona oculta a la que se accede usando Buceo.
57|Pozo Talo|Arriba del todo a la derecha.
61|Ruta 8|Entre los relieves de tierra.
62|Ruta 8|Parte norte, a la derecha.
63|Cueva Astilla|Segundo piso, arriba del todo, a la derecha de las rocas grandes.
64|Cueva Astilla|Primer piso, zona superior central; se llega desde el piso inferior.
65|Cueva Astilla|Piso más inferior, a la izquierda, frente al agua.
56|Pueblo Talo|Un poco arriba del Pozo, frente a una casa.
60|Ciudad Naos|Detrás de la Guardería Pokémon, a la izquierda.
59|Ciudad Naos|Segundo piso del Centro Pokémon.
42|Ciudad Spica|Segundo piso del Museo, esquina inferior derecha.
78|Ruta 10|Dentro de la casa de Agatha, en el piso de las camas.
66|Ruta 9|Bajando desde la entrada a Cueva Astilla, donde están las bayas.
68|Ruta 9|Debajo del establo, a la derecha entre los árboles.
69|Ruta 9|Al este de la granja, arriba entre unos árboles.
70|Ruta 9|Arriba y a la derecha de la Torre Pokémon.
75|Ruta 10|Sección norte, esquina entre árboles a la izquierda.
76|Ruta 10|Sección media, parte inferior derecha entre árboles.
77|Ruta 10|Sección sur, entre árboles cerca del tipo durmiendo y a la derecha del ninja.
164|Ruta 11|Al oeste de Ciudad Deneb, detrás del puzle de hielo, arriba del todo.
20|Central Eléctrica|Cerca de donde se encuentra Zapdos.
11|Ciudad Sirio|Arriba de la casa del alcalde.
87|Túnel Yucca|Piso 2, abajo a la izquierda.
88|Túnel Yucca|Piso superior, arriba a la derecha.
92|Ciudad Deneb|Detrás del gimnasio.
94|Ciudad Deneb|Piso 4 de la Tienda Secreta, en la tienda de acampar.
89|Cueva Helada|Desde la entrada, avanzando recto entre las rocas.
90|Cueva Helada|En la zona donde se invoca a Regice, entre las escaleras del medio.
91|Cueva Helada|Piso inferior, en el medio de la H.
111|Cueva Extravío|Arriba y a la izquierda, cerca de uno de los montañeros.
112|Zona Extravío|Dando la vuelta y pasando entre unos árboles.
9|Ruta 12|Debajo del Cementerio Can, abajo del todo entre la hierba.
6|Ruta 12|Tramo entre Ciudad Polar y Cueva Rocosa, entre unos árboles.
7|Ruta 12|Zona de los pilares de las Fuerzas de la Naturaleza, a la izquierda.
165|Ruta 12|Abajo del todo, en la división del pasto y la arena, cerca de Cueva Rocosa.
95|Ruta 13|Sección norte, antes del claro de los árboles.
96|Ruta 13|Sección sur, antes del Carril Bicis, en el centro.
101|Ruta 14|Sección sur; dando la vuelta con Surf, en la arena cerca de las bayas.
100|Ruta 14|Sección norte, entre palmeras en el centro.
106|Ruta 15|Esquina inferior derecha, cerca de los PokéManíacos.
107|Ruta 15|Sección sur, entre la hilera de árboles y la hierba alta.
15|Ruta 16|Entrando desde Pueblo Kena, arriba entre los árboles.
16|Ruta 16|Sección del río, donde estaba Suicune.
17|Ruta 16|Sección sur del río, abajo del todo a la derecha del río.
18|Ruta 16|Llegando a Ciudad Vega, entre árboles y plantíos.
25|Ruta 17|Donde estaba Entei, a la derecha del mapa.
26|Ruta 17|Un poco arriba de la casa de Skuiro.
24|Ruta 18|Tramo que conecta Ciudad Polar con Pueblo Kena, arriba a la derecha.
23|Ruta 18|Sección debajo de la conexión Polar-Kena, entre unos árboles.
128|Ruta 18|Al norte de Ciudad Antares, esquina superior izquierda.
129|Ruta 18|Al noroeste de Ciudad Antares, abajo y a la derecha de Cueva Metal.
115|Ruta 19|Justo arriba de la salida de Cueva Moonlight.
117|Ruta 19|Sección sur, esquina de las rocas.
120|Ruta 20|Sección este, abajo entre el montón de flores.
121|Ruta 20|Sección oeste, arriba de donde está el Ornitólogo.
124|Ruta 21|Usando Surf desde Ciudad Antares, esquina inferior derecha del deck.
141|Ruta 22|Abajo a la derecha, usando Surf.
153|Ruta 24|Frente al científico.
159|Ruta 25|Esquina superior derecha, donde estaba Latias.
12|Ciudad Polar|Detrás del gimnasio.
138|Puerto Luz|En el deck, a la derecha y bajando un poco.
157|Isla Sol|Abajo y a la derecha de la liga.
19|Ciudad Vega|Dentro de la casa con el Machoke, detrás del edificio de Pokémon Race.
10|Cementerio Can|A la derecha y abajo del lugar.
108|Pantano Swamp|Sección que conecta con Ruta 15, en el centro del lodo.
109|Pantano Swamp|Sección sur, en el centro del lodo.
110|Pantano Swamp|Sección oeste, cerca de Cueva Extravío, en el lodo.
122|Paraíso Floral|Subiendo, en el centro.
97|Carril Bicis|Sección que conecta con Ruta 13, a la izquierda.
98|Carril Bicis|Sección media, centro abajo.
99|Carril Bicis|Sección sur, a la izquierda de la entrada a la zona de hierba.
144|Desierto del Gaara|Atravesando Cueva Rocosa desde Ruta 12, abajo a la izquierda.
143|Desierto del Gaara|A la derecha y arriba de la casa de Mohamed.
142|Desierto del Gaara|Abajo y a la derecha de la cueva de Regigigas.
102|Río Hidra|Desde Ruta 14, parte inferior derecha.
116|Río Hidra|Subiendo a pie desde Ruta 19, en las rocas azules.
146|Zona Volcánica|Zona norte, antes del puente.
148|Zona Volcánica|Zona media, recto a la derecha del Drapion.
149|Zona Volcánica|Zona sur, en el camino angosto.
147|Zona Volcánica|Zona oeste, abajo a la izquierda del todo.
166|Bosque Místico|A la derecha, entre unos árboles. La guía la identifica por el lugar, sin número F3.
84|Ciudad Polar|Dentro de la Casa abandonada, cayendo desde el piso de arriba.
8|Centro Comercial de Ciudad Polar|Piso 4, abajo a la derecha.
163|Instituto Meteorológico|A la derecha de la entrada.
13|Cloaca Polar|A la derecha arriba del lugar.
14|Guarida Rocket|Casi en la entrada.
123|Ciudad Antares|Dentro de la biblioteca, a la izquierda.
134|Edificio Scorpio|Ciudad Antares, piso 21.
125|Centro de Investigación y Tecnología|Sótano 1, abajo a la derecha.
126|Centro de Investigación y Tecnología|Sótano 2, abajo del todo a la derecha.
127|Centro de Investigación y Tecnología|Sótano 3, a la derecha del ascensor entre las vidrieras.
140|Puerto Luz|Dentro del puerto, arriba a la izquierda.
139|Puerto Luz|Dentro del faro, piso inferior.
40|Gimnasio Spica|Parte superior derecha.
80|Gimnasio Naos|Arriba del todo a la izquierda.
79|Gimnasio Sirio|Arriba del todo a la izquierda.
93|Gimnasio Deneb|Piso de los entrenadores, al centro antes de la escalera.
136|Gimnasio Vega|Abajo a la derecha del todo, entre las palmeras.
137|Gimnasio Rigel|Sección a la derecha de Adalia.
85|Gimnasio Polar|A la izquierda de Locke.
135|Gimnasio Antares|Teletransportador más a la izquierda; sube y toma el de arriba. Habitación de la célula, arriba a la derecha.
71|Torre Pokémon|Piso 1, abajo.
72|Torre Pokémon|Piso 2, abajo del todo a la derecha.
73|Torre Pokémon|Piso 3, abajo del todo.
74|Torre Pokémon|Piso 4, arriba de la escalera de la izquierda.
27|Zona Safari|Sección inicial, abajo a la izquierda.
28|Zona Safari|Sección este, a la derecha debajo de donde estaban las bayas Algama.
29|Zona Safari|Sección sureste, abajo a la izquierda usando Surf.
30|Zona Safari|Sección sur, entre unos árboles.
3|Cueva Rocosa|Piso superior, entrando y avanzando un poco a la derecha.
4|Cueva Rocosa|Piso inferior, esquina derecha.
5|Cueva Rocosa|A la izquierda de donde se invoca a Regirock.
1|Túnel Gaara|Subsuelo, a la salida de la Guarida Flare.
2|Túnel Gaara|Subsuelo, parte más alta, donde está el huevo verde.
113|Cueva Moonlight|Sección de la entrada, antes de bajar al agua.
114|Cueva Moonlight|Piso inferior, cerca de la salida.
161|Cueva Moonlight|Sección a la que se accede con Cascada.
21|Cueva Caliente|A la izquierda de uno de los Golem de Alola Boss.
22|Cueva Caliente|Piso inferior, abajo a la derecha.
81|Cueva Vendaval|A la derecha de la entrada.
82|Cueva Vendaval|Piso inferior, abajo al centro.
145|Túnel Gaara|Piso de arriba, a la izquierda.
150|Cueva Ardiente|Primer piso, en el centro.
151|Cueva Ardiente|Segundo piso, esquina inferior izquierda.
130|Cueva Metal|Piso superior, a la izquierda y abajo.
131|Cueva Metal|Piso medio, centro abajo, cerca de una escalera.
132|Cueva Metal|Piso inferior, ala derecha de donde se invoca a Registeel.
154|Calle Victoria|Piso principal, esquina inferior izquierda.
155|Calle Victoria|Piso superior, a la derecha del todo.
156|Calle Victoria|Piso inferior, zona central derecha.
105|Ruta 12|Dentro del edificio Inter-Ruta, piso superior.
103|Ciudad Vega|Segundo piso de la Comisaría.
118|Pueblo Luna|A la izquierda de la estatua de Lunala.
152|Ruta 24|Bajando y dando la vuelta desde la Zona Volcánica, abajo del todo.
67|Granja Mu-mu|Donde venden la leche, a la derecha.
119|Ruinas Omega|Sala 7, a la izquierda y arriba de la sala de Rayquaza.
53|Pueblo Alba|Dentro del laboratorio del Profesor Oak, abajo y al centro.
41|Ciudad Spica|Laboratorio del Profesor Serbal, a la izquierda de un escritorio.
104|Ciudad Vega|Dentro del laboratorio del Profesor Elm.
83|Ciudad Polar|Laboratorio del Profesor Abedul, frente a la mesa verde.
86|Pueblo Kena|Dentro del laboratorio del Profesor Fonsi.
133|Guarida Galaxia|Segundo piso.
158|Liga Star|Esquina superior izquierda de la sala del Campeón.
`;

export const zygardeCells = rows.trim().split('\n').map((line, index) => {
  const [cellId, zone, detail] = line.split('|');
  return { guideOrder: index + 1, cellId: Number(cellId), zone, detail };
});

export const zygardeCellStats = {
  total: zygardeCells.length,
  uniqueGameIds: new Set(zygardeCells.map((cell) => cell.cellId)).size,
  source: 'Wiki Pokémon Reloaded: Ubicación de las células de Zygarde',
};
