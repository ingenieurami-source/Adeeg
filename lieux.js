// Lieux proposés dans la recherche. Positions : OpenStreetMap, carte des quartiers MapAction MA017 (2019)
// et Wikimapia. alt = autres noms ou orthographes ; top = affiché avant toute recherche.
// Les lieux ajoutés depuis l'espace administrateur viennent s'y ajouter (table app.places).
window.LIEUX = [
  { id: 'centre', fr: 'Centre-ville (place Menelik)', en: 'City centre (Menelik Square)', lat: 11.5948, lng: 43.1471, top: 1, alt: 'plateau de djibouti' },
  { id: 'heron', fr: 'Îlot du Héron', lat: 11.6200, lng: 43.1493, top: 1 },
  { id: 'heron2', fr: 'Héron', lat: 11.6165, lng: 43.1482 },
  { id: 'marabout', fr: 'Plateau du Marabout', lat: 11.6101, lng: 43.1489 },
  { id: 'serpent', fr: 'Plateau du Serpent', lat: 11.6067, lng: 43.1539, top: 1 },
  { id: 'peltier', fr: 'Hôpital Peltier', en: 'Peltier Hospital', lat: 11.6089, lng: 43.1540, alt: 'hopital general' },
  { id: 'port', fr: 'Port de Djibouti', en: 'Port of Djibouti', lat: 11.6091, lng: 43.1371 },
  { id: 'gare', fr: 'Ancienne gare', en: 'Old railway station', lat: 11.6056, lng: 43.1484 },
  { id: 'plaine', fr: 'La Plaine', lat: 11.6013, lng: 43.1513 },
  { id: 'siesta', fr: 'La Siesta', lat: 11.5998, lng: 43.1523, alt: 'plaine de la siesta plage' },
  { id: 'republique', fr: 'République', lat: 11.6003, lng: 43.1469, alt: 'boulevard de la republique' },
  { id: 'plaisance', fr: 'Port de plaisance', en: 'Marina', lat: 11.6013, lng: 43.1365 },
  { id: 'peche', fr: 'Port de pêche', en: 'Fishing port', lat: 11.5951, lng: 43.1337 },
  { id: 'hamoudi', fr: 'Mosquée Hamoudi', en: 'Hamoudi Mosque', lat: 11.5924, lng: 43.1461, alt: 'place mahmoud harbi place rimbaud marche central' },
  { id: 'theatre1', fr: 'Théâtre 1', lat: 11.5926, lng: 43.1439, alt: 'cite du theatre' },
  { id: 'theatre2', fr: 'Théâtre 2', lat: 11.5904, lng: 43.1403, alt: 'cite du theatre' },
  { id: 'einguela1', fr: 'Einguela 1', lat: 11.5881, lng: 43.1448, alt: 'cite einguela' },
  { id: 'einguela2', fr: 'Einguela 2', lat: 11.5913, lng: 43.1439, alt: 'cite einguela' },
  { id: 'q1', fr: 'Quartier 1', lat: 11.5902, lng: 43.1464 },
  { id: 'q2', fr: 'Quartier 2', lat: 11.5917, lng: 43.1485 },
  { id: 'q3', fr: 'Quartier 3', lat: 11.5872, lng: 43.1515 },
  { id: 'q4', fr: 'Quartier 4', lat: 11.5866, lng: 43.1468 },
  { id: 'q5', fr: 'Quartier 5', lat: 11.5839, lng: 43.1502 },
  { id: 'q6', fr: 'Quartier 6', lat: 11.5817, lng: 43.1441 },
  { id: 'q7', fr: 'Quartier 7', lat: 11.5761, lng: 43.1420, top: 1 },
  { id: 'q7sud', fr: 'Quartier 7 Sud', lat: 11.5739, lng: 43.1433 },
  { id: 'q7bis', fr: 'Quartier 7 bis', lat: 11.5702, lng: 43.1372 },
  { id: 'boulaos', fr: 'Boulaos', lat: 11.5829, lng: 43.1558 },
  { id: 'brise1', fr: 'Brise de mer 1', lat: 11.5939, lng: 43.1519 },
  { id: 'brise2', fr: 'Brise de mer 2', lat: 11.5894, lng: 43.1531 },
  { id: 'brise3', fr: 'Brise de mer 3', lat: 11.5833, lng: 43.1545 },
  { id: 'salinenord', fr: 'Saline Nord', lat: 11.5900, lng: 43.1363, alt: 'les salines nord' },
  { id: 'salinesouest', fr: 'Salines Ouest', lat: 11.5836, lng: 43.1358, alt: 'les salines' },
  { id: 'salinessud', fr: 'Salines Ouest (sud)', lat: 11.5732, lng: 43.1310, alt: 'les salines' },
  { id: 'fnp', fr: 'Cité FNP', lat: 11.5860, lng: 43.1389, alt: 'police force nationale' },
  { id: 'arhiba', fr: 'Cité Arhiba', lat: 11.5809, lng: 43.1380 },
  { id: 'arhiba2', fr: 'Arhiba 2', lat: 11.5835, lng: 43.1365 },
  { id: 'makka', fr: 'Makka Al Moukarama', lat: 11.5793, lng: 43.1340, alt: 'maka al mukarama' },
  { id: 'riad', fr: 'Marché Riad', en: 'Riad Market', lat: 11.5779, lng: 43.1346, alt: 'riyad' },
  { id: 'bourakibir', fr: 'Bourakibir', lat: 11.5779, lng: 43.1397, alt: 'bour a kibir boura kibir' },
  { id: 'poudriere', fr: 'Poudrière', lat: 11.5756, lng: 43.1372, alt: 'cite poudriere' },
  { id: 'wadagir1', fr: 'Wadagir 1', lat: 11.5746, lng: 43.1352, alt: 'wadajir ouadagir' },
  { id: 'wadagir2', fr: 'Wadagir 2', lat: 11.5762, lng: 43.1323, alt: 'wadajir ouadagir' },
  { id: 'stadegouled', fr: 'Stade Hassan Gouled', en: 'Hassan Gouled Stadium', lat: 11.5742, lng: 43.1319 },
  { id: 'gachamaleh', fr: 'Gachamaleh', lat: 11.5722, lng: 43.1356 },
  { id: 'progres', fr: 'Cité Progrès', lat: 11.5678, lng: 43.1333, alt: 'cite du progres' },
  { id: 'stade', fr: 'Cité Stade', lat: 11.5756, lng: 43.1469, alt: 'cite du stade' },
  { id: 'stade2', fr: 'Cité Stade 2', lat: 11.5784, lng: 43.1482, alt: 'cite du stade' },
  { id: 'guelleh', fr: 'Guelleh Batal', lat: 11.5737, lng: 43.1483 },
  { id: 'gabode', fr: 'Cité Gabode', lat: 11.5696, lng: 43.1457 },
  { id: 'gabode1', fr: 'Gabode 1', lat: 11.5756, lng: 43.1505 },
  { id: 'gabode2', fr: 'Gabode 2', lat: 11.5721, lng: 43.1496 },
  { id: 'gabode3', fr: 'Gabode 3', lat: 11.5683, lng: 43.1509 },
  { id: 'gabode4', fr: 'Gabode 4', lat: 11.5695, lng: 43.1483 },
  { id: 'gabode5', fr: 'Gabode 5', lat: 11.5623, lng: 43.1461 },
  { id: 'salman', fr: 'Mosquée Salman', en: 'Salman Mosque', lat: 11.5692, lng: 43.1533 },
  { id: 'zis', fr: 'Zone industrielle Sud', en: 'South industrial area', lat: 11.5744, lng: 43.1566 },
  { id: 'monclar', fr: 'Monclar', lat: 11.5634, lng: 43.1514, alt: 'quartier monclar camp' },
  { id: 'aviation', fr: 'Aviation', lat: 11.5588, lng: 43.1533 },
  { id: 'haramous', fr: 'Haramous', lat: 11.5655, lng: 43.1652, top: 1 },
  { id: 'aeroport', fr: 'Aéroport', en: 'Airport', lat: 11.5530, lng: 43.1492, top: 1, alt: 'aerogare ambouli' },
  { id: 'ambouli', fr: 'Ambouli', lat: 11.5634, lng: 43.1359, top: 1 },
  { id: 'lotambouli', fr: 'Lotissement Ambouli', lat: 11.5570, lng: 43.1396 },
  { id: 'djebel', fr: 'Djebel', lat: 11.5607, lng: 43.1411, alt: 'jebel' },
  { id: 'balbala', fr: 'Balbala', lat: 11.5560, lng: 43.1128, top: 1 },
  { id: 'ancienbalbala', fr: 'Balbala Ancien', lat: 11.5532, lng: 43.1196, alt: 'ancien balbala ancienne balbala adi' },
  { id: 'cheikhosman', fr: 'Cité Cheikh Osman', lat: 11.5566, lng: 43.1222 },
  { id: 'cheikhmoussa', fr: 'Cité Cheikh Moussa', lat: 11.5654, lng: 43.1179, top: 1 },
  { id: 'luxembourg', fr: 'Cité Luxembourg', lat: 11.5623, lng: 43.1170 },
  { id: 'luxembourg2', fr: 'Cité Luxembourg 2', lat: 11.5613, lng: 43.1179 },
  { id: 'phare', fr: 'Phare d’Ambouli', en: 'Ambouli lighthouse', lat: 11.5627, lng: 43.1240 },
  { id: 'quarawil', fr: 'Quarawil', lat: 11.5597, lng: 43.1215, alt: 'karawil' },
  { id: 'bahache', fr: 'Bahache', lat: 11.5593, lng: 43.1150, alt: 'bahach' },
  { id: 'agadalis', fr: 'Agadalis', lat: 11.5564, lng: 43.1099, alt: 'aga dalis' },
  { id: 't3', fr: 'T3', lat: 11.5537, lng: 43.1098 },
  { id: 'wahlenord', fr: 'Wahlé Daba Nord', lat: 11.5603, lng: 43.1061, alt: 'wahladaba nord wahli daba' },
  { id: 'wahlesud', fr: 'Wahlé Daba Sud', lat: 11.5562, lng: 43.1054, alt: 'wahladaba sud wahli daba' },
  { id: 'bacheaeau', fr: 'Bâche à eau', lat: 11.5520, lng: 43.1052 },
  { id: 'bq5', fr: 'Balbala Quartier 5', lat: 11.5649, lng: 43.1100, alt: 'quartier 5 balbala q5' },
  { id: 'bq11', fr: 'Balbala Quartier 11', lat: 11.5517, lng: 43.1130, alt: 'quartier 11 balbala q11' },
  { id: 'lyceebalbala', fr: 'Lycée de Balbala', lat: 11.5525, lng: 43.1118 },
  { id: 'fukuzawa', fr: 'Collège de Fukuzawa', lat: 11.5614, lng: 43.1181 },
  { id: 'dogley', fr: 'Dogley', lat: 11.5731, lng: 43.1114, alt: 'dogleh' },
  { id: 'barwaqo', fr: 'Cité Barwaqo', lat: 11.5674, lng: 43.1095 },
  { id: 'barwaqo2', fr: 'Cité Barwaqo 2', lat: 11.5457, lng: 43.1084, alt: 'bouldhuqo' },
  { id: 'osbo', fr: 'Tour Osbo', lat: 11.5700, lng: 43.1088, alt: 'tour ousbo' },
  { id: 'hayabley', fr: 'Hayabley', lat: 11.5705, lng: 43.0964, top: 1 },
  { id: 'placehayabley', fr: 'Place centrale de Hayabley', en: 'Hayabley central square', lat: 11.5667, lng: 43.1036, alt: 'marche de hayableh' },
  { id: 'hodan', fr: 'Hodan', lat: 11.5551, lng: 43.0944, top: 1, alt: 'cite hodan hodane' },
  { id: 'hodan1', fr: 'Cité Hodan 1', lat: 11.5564, lng: 43.0983, alt: 'hodane 1' },
  { id: 'hodan2', fr: 'Cité Hodan 2', lat: 11.5572, lng: 43.0916, alt: 'hodane 2' },
  { id: 'alrahma', fr: 'Hôpital Al-Rahma', en: 'Al-Rahma Hospital', lat: 11.5585, lng: 43.0955, alt: 'complexe de la misericorde' },
  { id: 'pk12', fr: 'PK12', lat: 11.5562, lng: 43.0691, top: 1 },
  { id: 'bouldhuqo', fr: 'Bouldhuqo', lat: 11.5442, lng: 43.0862, alt: 'djaga bouldhouq' },
  { id: 'gargaar', fr: 'Cité Gargaar', lat: 11.5376, lng: 43.0804 },
  { id: 'universite', fr: 'Université de Djibouti (Balbala)', en: 'University of Djibouti (Balbala)', lat: 11.5384, lng: 43.1167, alt: 'campus' },
  { id: 'doralehq', fr: 'Doraleh', lat: 11.5781, lng: 43.0853 },
  { id: 'doraleh', fr: 'Port de Doraleh', en: 'Doraleh Port', lat: 11.5912, lng: 43.0693 },
  { id: 'nagad', fr: 'Gare de Nagad', en: 'Nagad railway station', lat: 11.5234, lng: 43.1281 },
  { id: 'nagadv', fr: 'Nagad', lat: 11.5159, lng: 43.1337 },
  { id: 'damerjog', fr: 'Damerjog', lat: 11.4872, lng: 43.1876, alt: 'damerdjog' }
];

// Liste réelle = lieux ci-dessus + changements de l'administrateur (app.places).
// base = id d'un lieu ci-dessus qui a été renommé, déplacé ou retiré (hidden).
window.fusionLieux = function (list) {
  list = list || [];
  const by = {};
  list.forEach(x => { if (x.base) by[x.base] = x; });
  const out = [];
  window.LIEUX.forEach(p => {
    const o = by[p.id];
    if (!o) out.push(p);
    else if (!o.hidden) out.push(o.name === p.fr ? Object.assign({}, p, { lat: o.lat, lng: o.lng }) : { id: p.id, fr: o.name, lat: o.lat, lng: o.lng, top: p.top });
  });
  list.forEach(x => { if (!x.base && !x.hidden) out.push({ id: x.id, fr: x.name, lat: x.lat, lng: x.lng }); });
  return out;
};

// Écrit les noms à côté des points, sans qu'ils se chevauchent ; en zoomant, tous apparaissent.
// rows : [{ key, name, lat, lng, top }] ; opt : on = lieu choisi, haut / bas = bandes cachées de la carte, eviter = points à laisser libres
window.nomsSurCarte = function (map, layer, rows, opt) {
  opt = opt || {};
  layer.clearLayers();
  const ruler = window.nomsSurCarte.ruler || (window.nomsSurCarte.ruler = document.createElement('canvas').getContext('2d'));
  ruler.font = '700 12px Inter, system-ui, sans-serif';
  const size = map.getSize(), y0 = opt.haut || 0, y1 = size.y - (opt.bas || 0), used = [], seen = [];
  const at = p => map.latLngToContainerPoint([p.lat, p.lng]);
  (opt.eviter || []).forEach(p => { const c = at(p); used.push([c.x - 16, c.y - 16, c.x + 16, c.y + 16]); });
  rows.forEach(p => { const c = at(p); if (c.x > 0 && c.x < size.x && c.y > y0 && c.y < y1) { seen.push({ p, c }); used.push([c.x - 6, c.y - 6, c.x + 6, c.y + 6]); } });
  const on = x => opt.on != null && x.p.key === opt.on;
  seen.sort((a, b) => on(b) - on(a) || !!b.p.top - !!a.p.top);
  let missing = 0;
  seen.forEach(x => {
    const w = ruler.measureText(x.p.name).width + 4, cx = x.c.x, cy = x.c.y, g = on(x) ? 14 : 10;
    const spots = [[cx + g, cy - 8], [cx - g - w, cy - 8], [cx - w / 2, cy - g - 15], [cx - w / 2, cy + g - 1]];
    const free = spots.find(([l, t]) => l >= 0 && l + w <= size.x && t >= y0 && t + 16 <= y1 && !used.some(u => l < u[2] && l + w > u[0] && t < u[3] && t + 16 > u[1])) || (on(x) ? spots[2] : null);
    if (!free) { missing++; return; }
    used.push([free[0], free[1], free[0] + w, free[1] + 16]);
    const el = document.createElement('span'); el.textContent = x.p.name;
    L.marker([x.p.lat, x.p.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'plab', html: el, iconSize: [w, 16], iconAnchor: [cx - free[0], cy - free[1]] }) }).addTo(layer);
  });
  return missing;
};
// Le doigt est large : lieu le plus proche du point touché, dans un rayon en pixels
window.lieuTouche = function (map, rows, point, rayon) {
  let best = null, bd = rayon;
  rows.forEach(p => { const d = map.latLngToContainerPoint([p.lat, p.lng]).distanceTo(point); if (d <= bd) { bd = d; best = p; } });
  return best;
};
