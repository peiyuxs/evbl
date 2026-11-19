const $ = s => document.querySelector(s);
const svg = d3.select('#map');
const choroplethGreen = d3.interpolateRgbBasis(['#dcefe0', '#afd3b5', '#72ad7e', '#34764c', '#154c32']);
const heatScale = d3.scaleSequential(choroplethGreen).domain([1, 60]);
const S = { level: 'states', state: null, county: null, municipality: null, filter: '' };
let states, counties, munis;

const stateNames = { NJ: 'New Jersey', CA: 'California' };
const areaLabel = () => S.state === 'CA' ? 'county division' : 'municipality';

const zoom = d3.zoom().scaleExtent([1, 14]).on('zoom', event => {
  svg.select('.map-layer').attr('transform', event.transform);
  svg.selectAll('.pin-symbol').attr('transform', `scale(${1 / event.transform.k})`);
});

async function getJSON(file) {
  const response = await fetch(`../data/${file}`);
  if (!response.ok) throw new Error(`Could not load map data (${response.status}).`);
  return response.json();
}

function hashCount(key) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(hash) % 60 + 1;
}

function decorate(data) {
  data.features.forEach(feature => {
    const count = Number(feature.properties.laws);
    feature.properties.laws = Number.isFinite(count) && count > 0 ? count : hashCount(feature.properties.id);
    feature.properties.enabled = ['NJ', 'CA'].includes(feature.properties.id);
  });
  return data;
}

async function init() {
  try {
    states = decorate(await getJSON('states.geojson'));
    render();
  } catch (error) {
    $('#side-copy').textContent = `Could not load map data: ${error.message}`;
  }
}

async function openState(id) {
  try {
    [counties, munis] = await Promise.all([
      getJSON(`${id}_counties.geojson`), getJSON(`${id}_munis.geojson`),
    ]);
    decorate(counties);
    decorate(munis);
    Object.assign(S, { level: 'counties', state: id, county: null, municipality: null, filter: '' });
    resetZoom();
    render();
  } catch (error) {
    $('#side-copy').textContent = `Could not load ${stateNames[id]}: ${error.message}`;
  }
}

function openCounty(feature) {
  S.county = feature;
  S.municipality = null;
  S.level = 'municipalities';
  S.filter = '';
  resetZoom();
  render();
}

function selectMunicipality(feature) {
  S.municipality = feature;
  render();
}

function goTo(level) {
  if (level === 'states') {
    Object.assign(S, { level: 'states', state: null, county: null, municipality: null, filter: '' });
  } else if (level === 'counties') {
    Object.assign(S, { level: 'counties', county: null, municipality: null, filter: '' });
  }
  resetZoom();
  render();
}

function resetZoom() {
  svg.call(zoom.transform, d3.zoomIdentity);
}

function selectedStateFeature() {
  return states.features.find(feature => feature.properties.id === S.state);
}

function stateProjection() {
  if (S.state === 'CA') {
    return d3.geoConicEqualArea().rotate([120, 0]).center([0, 37.25]).parallels([33, 45]);
  }
  return d3.geoConicEqualArea().rotate([74.5, 0]).center([0, 40]).parallels([38.5, 41.5]);
}

function setLegendDomain() {
  let features;
  if (S.level === 'states') features = states.features.filter(feature => feature.properties.enabled);
  else if (S.level === 'counties') features = [...counties.features, ...munis.features];
  else features = [...counties.features, ...munis.features.filter(feature => feature.properties.county_id === S.county.properties.id)];
  const values = features.map(feature => Number(feature.properties.laws)).filter(Number.isFinite);
  const min = d3.min(values) ?? 1;
  const max = d3.max(values) ?? 60;
  heatScale.domain([min, max === min ? min + 1 : max]);
  $('#legend-min').textContent = String(min);
  $('#legend-max').textContent = String(max);
}

function render() {
  const box = svg.node().getBoundingClientRect();
  const width = Math.max(1, box.width), height = Math.max(1, box.height);
  svg.attr('viewBox', `0 0 ${width} ${height}`);
  const extent = [[28, 28], [width - 28, height - 28]];
  setLegendDomain();
  let projection, draw;
  if (S.level === 'states') {
    projection = d3.geoAlbersUsa().fitExtent(extent, states);
  } else if (S.level === 'counties') {
    projection = stateProjection().fitExtent(extent, selectedStateFeature());
  } else {
    projection = stateProjection().fitExtent(extent, S.county);
  }
  draw = d3.geoPath(projection);

  svg.selectAll('*').remove();
  const layer = svg.append('g').attr('class', 'map-layer')
    .attr('transform', d3.zoomTransform(svg.node()));

  if (S.level === 'states') drawStates(layer, draw);
  else if (S.level === 'counties') drawCounties(layer, draw);
  else drawMunicipalities(layer, draw);

  updateMapCaption();
  renderSidebar();
}

function addAreaPaths(layer, features, draw, onClick, classes, interactive = true) {
  layer.selectAll('path.area').data(features, d => d.properties.id).join('path')
    .attr('class', d => `area ${classes(d)}`)
    .attr('role', interactive ? 'button' : null)
    .attr('tabindex', d => interactive && classes(d) !== 'unavailable' ? 0 : null)
    .attr('aria-label', d => `${d.properties.name}, ${d.properties.laws} placeholder laws`)
    .attr('d', draw)
    .attr('fill', d => heatScale(d.properties.laws || 1))
    .on('click', (event, feature) => onClick(feature))
    .on('keydown', (event, feature) => {
      if (interactive && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        onClick(feature);
      }
    })
    .on('mousemove', showTip)
    .on('mouseleave', hideTip);
}

function drawStates(layer, draw) {
  addAreaPaths(layer, states.features, draw,
    feature => feature.properties.enabled && openState(feature.properties.id),
    feature => feature.properties.enabled ? 'available' : 'unavailable');
}

function drawCounties(layer, draw) {
  addAreaPaths(layer, counties.features, draw, openCounty, () => 'available');
  drawPins(layer, munis.features, draw);
}

function drawMunicipalities(layer, draw) {
  const background = layer.append('g').attr('class', 'county-context');
  addAreaPaths(background, counties.features, draw, () => {}, feature =>
    feature.properties.id === S.county.properties.id ? 'county-selected' : 'county-muted', false);
  const points = munis.features.filter(feature => feature.properties.county_id === S.county.properties.id);
  drawPins(layer, points, draw);
}

function drawPins(layer, points, draw) {
  const pins = layer.append('g').attr('class', 'pins').selectAll('g.pin')
    .data(points, d => d.properties.id).join('g')
    .attr('class', feature => `pin${S.municipality?.properties.id === feature.properties.id ? ' selected' : ''}`)
    .attr('transform', feature => {
      const properties = feature.properties;
      const point = Number.isFinite(Number(properties.pin_lon)) && Number.isFinite(Number(properties.pin_lat))
        ? draw.projection()([Number(properties.pin_lon), Number(properties.pin_lat)])
        : draw.centroid(feature);
      return `translate(${point})`;
    })
    .attr('role', 'button')
    .attr('tabindex', 0)
    .attr('aria-label', feature => `${feature.properties.name}, ${feature.properties.laws} placeholder laws`)
    .on('click', (event, feature) => { event.stopPropagation(); selectMunicipality(feature); })
    .on('keydown', (event, feature) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectMunicipality(feature); }
    })
    .on('mousemove', showTip)
    .on('mouseleave', hideTip);
  const symbol = pins.append('g').attr('class', 'pin-symbol')
    .attr('transform', `scale(${1 / d3.zoomTransform(svg.node()).k})`);
  symbol.append('path').attr('class', 'pin-body')
    .attr('d', 'M0,14 C-1.8,11.5 -9.5,1.8 -9.5,-5.2 A9.5,9.5 0 1,1 9.5,-5.2 C9.5,1.8 1.8,11.5 0,14Z')
    .attr('fill', feature => heatScale(feature.properties.laws));
  symbol.append('circle').attr('class', 'pin-hole').attr('cx', 0).attr('cy', -5.2).attr('r', 4.2);
}

function showTip(event, feature) {
  const tip = $('#tip');
  const parent = $('#stage').getBoundingClientRect();
  tip.textContent = `${feature.properties.name} · ${feature.properties.laws} placeholder laws`;
  tip.style.left = `${event.clientX - parent.left + 14}px`;
  tip.style.top = `${event.clientY - parent.top + 14}px`;
  tip.hidden = false;
}

function hideTip() { $('#tip').hidden = true; }

function updateMapCaption() {
  const caption = $('#map-caption');
  if (S.level === 'states') caption.textContent = 'Choose New Jersey or California to explore.';
  else if (S.level === 'counties') caption.textContent = `${stateNames[S.state]} · Pins show local areas statewide. Choose a county to zoom in.`;
  else caption.textContent = `${stateNames[S.state]} · ${S.county.properties.name} · Choose a pin for details.`;
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderSidebar() {
  $('#back-us').hidden = S.level === 'states';
  $('#back-state').hidden = S.level !== 'municipalities';
  $('#nav-actions').hidden = S.level === 'states';
  $('#nav-actions').classList.toggle('single', S.level === 'counties');
  const breadcrumbs = $('#breadcrumbs');
  breadcrumbs.replaceChildren();
  if (S.level !== 'states') addCrumb(breadcrumbs, 'United States', () => goTo('states'));
  if (S.state) addCrumb(breadcrumbs, stateNames[S.state], () => goTo('counties'));
  if (S.county) addCrumb(breadcrumbs, S.county.properties.name);

  const title = $('#side-title');
  const copy = $('#side-copy');
  if (S.level === 'states') {
    title.textContent = 'Choose a state';
    copy.textContent = 'Start with a supported state. The map will zoom to its counties.';
    $('#place-details').replaceChildren();
    renderStateCards();
  } else if (S.level === 'counties') {
    title.textContent = stateNames[S.state];
    copy.textContent = 'Pins are shown across the state. Choose any pin for details, or choose a county to zoom in.';
    renderCountyList();
    if (S.municipality) renderPlaceDetails();
    else $('#place-details').replaceChildren();
  } else {
    title.textContent = S.county.properties.name;
    copy.textContent = `Browse ${areaLabel()} pins in ${S.county.properties.name}.`;
    renderMunicipalityList();
    renderPlaceDetails();
  }
  $('#heat-legend').hidden = false;
}

function addCrumb(container, label, action) {
  if (container.childElementCount) container.appendChild(node('span', 'crumb-sep', '›'));
  if (action) {
    const button = node('button', 'crumb', label);
    button.type = 'button';
    button.onclick = action;
    container.appendChild(button);
  } else container.appendChild(node('span', 'crumb current', label));
}

function renderStateCards() {
  const list = $('#location-list');
  list.replaceChildren(node('h3', '', 'Available states'));
  ['NJ', 'CA'].forEach(id => {
    const card = node('button', 'location-card');
    card.type = 'button';
    card.append(node('span', 'location-name', stateNames[id]));
    card.append(node('span', 'location-meta', 'Click to browse counties'));
    card.onclick = () => openState(id);
    list.appendChild(card);
  });
}

function renderCountyList() {
  const list = $('#location-list');
  list.replaceChildren(node('h3', '', `Counties · ${counties.features.length}`));
  const input = node('input', 'list-search');
  input.type = 'search';
  input.placeholder = 'Find a county';
  input.value = S.filter;
  input.setAttribute('aria-label', 'Find a county');
  input.oninput = () => { S.filter = input.value; renderCountyRows(list, input); };
  list.appendChild(input);
  renderCountyRows(list, input);
}

function renderCountyRows(list, input) {
  list.querySelectorAll('.location-card').forEach(row => row.remove());
  const term = S.filter.toLowerCase();
  counties.features.filter(feature => feature.properties.name.toLowerCase().includes(term))
    .sort((a, b) => a.properties.name.localeCompare(b.properties.name))
    .forEach(feature => {
      const card = node('button', 'location-card compact');
      card.type = 'button';
      card.append(node('span', 'location-name', feature.properties.name));
      card.append(node('span', 'location-meta', `${feature.properties.laws} placeholder laws`));
      card.onclick = () => openCounty(feature);
      list.appendChild(card);
    });
  if (input.value !== S.filter) input.value = S.filter;
}

function renderMunicipalityList() {
  const list = $('#location-list');
  list.replaceChildren(node('h3', '', `${S.state === 'CA' ? 'County divisions' : 'Municipalities'} · ${placesInCounty().length}`));
  const input = node('input', 'list-search');
  input.type = 'search';
  input.placeholder = `Find a ${areaLabel()}`;
  input.value = S.filter;
  input.setAttribute('aria-label', `Find a ${areaLabel()}`);
  input.oninput = () => { S.filter = input.value; renderMunicipalityRows(list, input); };
  list.appendChild(input);
  renderMunicipalityRows(list, input);
}

function placesInCounty() {
  return munis.features.filter(feature => feature.properties.county_id === S.county.properties.id);
}

function renderMunicipalityRows(list, input) {
  list.querySelectorAll('.location-card').forEach(row => row.remove());
  const term = S.filter.toLowerCase();
  placesInCounty().filter(feature => feature.properties.name.toLowerCase().includes(term))
    .sort((a, b) => a.properties.name.localeCompare(b.properties.name))
    .forEach(feature => {
      const card = node('button', `location-card compact${S.municipality?.properties.id === feature.properties.id ? ' active' : ''}`);
      card.type = 'button';
      card.append(node('span', 'location-name', feature.properties.name));
      card.append(node('span', 'location-meta', `${feature.properties.laws} placeholder laws`));
      card.onclick = () => selectMunicipality(feature);
      list.appendChild(card);
    });
  if (input.value !== S.filter) input.value = S.filter;
}

function renderPlaceDetails() {
  const details = $('#place-details');
  details.replaceChildren();
  const selected = S.municipality || S.county;
  const kind = S.municipality ? (S.state === 'CA' ? 'Census county division' : 'Municipality') : 'County';
  const parentCounty = S.municipality
    ? counties.features.find(feature => feature.properties.id === S.municipality.properties.county_id)
    : S.county;
  details.appendChild(node('h3', '', S.municipality ? 'Pin details' : 'County overview'));
  details.appendChild(node('div', 'detail-kind', kind));
  details.appendChild(node('h2', 'detail-title', selected.properties.name));
  const facts = node('dl', 'facts');
  addFact(facts, 'State', stateNames[S.state]);
  if (S.municipality && parentCounty) addFact(facts, 'County', parentCounty.properties.name);
  addFact(facts, 'Area ID', selected.properties.id);
  addFact(facts, 'Placeholder laws', String(selected.properties.laws));
  details.appendChild(facts);
  details.appendChild(node('p', 'placeholder-note', 'Example legal topics · placeholder data'));
  const laws = staticSearch({ state: S.state, counties: S.municipality ? [] : [S.county.properties.name], munis: S.municipality ? [S.municipality.properties.name] : [] });
  laws.results.slice(0, 3).forEach(law => {
    const item = node('button', 'law-card');
    item.type = 'button';
    item.append(node('strong', '', law.title));
    item.append(node('span', '', `${law.citation} · ${law.jurisdiction}`));
    item.onclick = () => openLawDetails(law);
    details.appendChild(item);
  });
}

function openLawDetails(law) {
  $('#law-title').textContent = law.title;
  $('#law-meta').textContent = law.citation;
  $('#law-area').textContent = law.jurisdiction;
  $('#law-summary').textContent = law.summary;
  const searchUrl = new URL('search.html', window.location.href);
  searchUrl.searchParams.set('law', law.title);
  searchUrl.searchParams.set('citation', law.citation);
  searchUrl.searchParams.set('area', law.jurisdiction);
  $('#law-search').href = searchUrl.href;
  $('#law-dialog').showModal();
}

function addFact(list, label, value) {
  list.append(node('dt', '', label), node('dd', '', value));
}

function staticSearch(body) {
  const areas = body.munis.length ? body.munis : body.counties.length ? body.counties : [body.state];
  const topics = ['Data Privacy', 'Consumer Protection', 'Zoning', 'Tenant Rights', 'Environmental Review'];
  const results = areas.flatMap(area => {
    const hash = hashCount(area);
    return [0, 1, 2].map(i => ({
      jurisdiction: area,
      title: `${topics[(hash + i) % topics.length]} Act (placeholder)`,
      citation: `§ ${hash % 90 + 10}.${i + 1}`,
      summary: 'Placeholder summary. Connect legal data to see verified statutes.',
    }));
  });
  return { count: results.length, results };
}

$('#zoom-in').onclick = () => svg.transition().duration(180).call(zoom.scaleBy, 1.5);
$('#zoom-out').onclick = () => svg.transition().duration(180).call(zoom.scaleBy, 1 / 1.5);
$('#zoom-reset').onclick = () => svg.transition().duration(180).call(zoom.transform, d3.zoomIdentity);
$('#back-state').onclick = () => goTo('counties');
$('#back-us').onclick = () => goTo('states');
$('#law-close').onclick = () => $('#law-dialog').close();
$('#law-dialog').addEventListener('click', event => {
  if (event.target === $('#law-dialog')) $('#law-dialog').close();
});
svg.call(zoom);
window.addEventListener('resize', () => { if (states) { resetZoom(); render(); } });
init();
