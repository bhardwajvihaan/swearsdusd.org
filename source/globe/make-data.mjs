/* Makes ../../globe/land.json (coastlines and borders) and ../../globe/places.txt (cities). They're already made, so you'd only run this to change them:
   npm install --no-save world-atlas us-atlas topojson-client topojson-simplify topojson-server all-the-cities && node globe/make-data.mjs
   Coastlines come from Natural Earth. Cities come from GeoNames (geonames.org, CC BY 4.0), which the globe page credits. */
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const need = createRequire(import.meta.url), {feature, mesh} = need('topojson-client'), {presimplify, simplify, filter, filterWeight} = need('topojson-simplify'), {topology} = need('topojson-server');
const world = need('world-atlas/countries-50m.json'), us = need('us-atlas/states-10m.json');
const both = topology({land: feature(world, world.objects.land), borders: mesh(world, world.objects.countries, (a, b) => a !== b), states: mesh(us, us.objects.states, (a, b) => a !== b)}, 1e4);
let t = simplify(presimplify(both), .04); t = filter(t, filterWeight(t, .15));
writeFileSync(new URL('../../globe/land.json', import.meta.url), JSON.stringify(t));
/* One line per place, biggest first: region, name, latitude, longitude. US states are lowercase (ca) and countries are uppercase (CA). */
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const seen = new Set, rows = need('all-the-cities').filter(c => c.country === 'US' ? c.population >= 1000 : c.population >= 40000).sort((a, b) => b.population - a.population).flatMap(c => {
  const r = c.country === 'US' ? c.adminCode.toLowerCase() : c.country, n = plain(c.name), k = r + n, [x, y] = c.loc.coordinates; if (!n || seen.has(k)) return []; seen.add(k); return [[r, n, y.toFixed(2), x.toFixed(2)].join(',')] });
writeFileSync(new URL('../../globe/places.txt', import.meta.url), rows.join('\n'));
console.log(rows.length + ' places');
