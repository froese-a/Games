(() => {
  const $ = (id) => document.getElementById(id);
  const kategorien = Suche.kategorien(SPIELE);
  let kategorie = '';
  let fortschritt = {};   // aus dem Konto, je Spiel ein kurzer Text

  // Suche und Filter stehen in der Adresse, damit sie beim Neuladen noch da sind
  function ausAdresse() {
    const p = new URLSearchParams(location.search);
    $('suche').value = p.get('suche') || '';
    kategorie = kategorien.includes(p.get('kategorie')) ? p.get('kategorie') : '';
  }
  function inAdresse() {
    const p = new URLSearchParams();
    if ($('suche').value.trim()) p.set('suche', $('suche').value.trim());
    if (kategorie) p.set('kategorie', kategorie);
    try { history.replaceState(null, '', p.size ? '?' + p : location.pathname); } catch { /* manche Browser sperren das */ }
  }

  function el(tag, eigenschaften = {}, ...kinder) {
    const e = Object.assign(document.createElement(tag), eigenschaften);
    e.append(...kinder);
    return e;
  }

  function karte(s) {
    const titel = el('h2', {}, el('a', { href: s.adresse, target: '_blank', rel: 'noopener', ariaLabel: s.name + ', öffnet in einem neuen Tab' }, s.name));
    const merkmale = el('p', { className: 'merkmale' }, s.kategorien.join(', '));
    if (s.alter) merkmale.prepend(el('b', {}, s.alter), ' ');
    const li = el('li', {},
      el('div', { className: 'bild' }, el('img', { src: s.bild, alt: s.bildtext, width: 960, height: 600 })),
      el('div', { className: 'info' }, titel,
        el('div', { className: 'text' }, el('p', {}, s.text), merkmale,
          ...(fortschritt[s.id] ? [el('p', { className: 'stand' }, 'In deinem Konto: ', el('b', {}, fortschritt[s.id]))] : [])),
        el('span', { className: 'spielen', ariaHidden: 'true' }, 'Spielen')));
    li.style.setProperty('--farbe', s.farbe);
    li.style.viewTransitionName = s.id;
    return li;
  }

  for (const k of ['', ...kategorien]) {
    const knopf = el('button', { type: 'button' }, k || 'Alle');
    knopf.dataset.kategorie = k;
    knopf.addEventListener('click', () => { kategorie = k; gleitend(zeige); });
    $('filter').append(knopf);
  }

  function zeige() {
    const treffer = Suche.finde(SPIELE, $('suche').value, kategorie);
    $('liste').replaceChildren(...treffer.map(karte));
    $('leer').hidden = treffer.length > 0;
    $('anzahl').textContent = treffer.length === 1 ? '1 Spiel' : `${treffer.length} Spiele`;
    for (const b of $('filter').children) b.setAttribute('aria-pressed', b.dataset.kategorie === kategorie);
    inAdresse();
  }

  // Beim Filtern rutschen die Spiele sichtbar an ihren neuen Platz
  function gleitend(aendere) {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) aendere();
    else document.startViewTransition(aendere);
  }

  $('suche').addEventListener('input', zeige);
  $('suchform').addEventListener('submit', (e) => { e.preventDefault(); $('suche').blur(); });
  $('alle').addEventListener('click', () => { $('suche').value = ''; kategorie = ''; zeige(); $('suche').focus(); });

  ausAdresse();
  zeige();

  // Anmeldung, gilt für alle Spiele
  async function ladeFortschritt() {
    fortschritt = await GamesKonto.fortschritt();
    zeige();
  }
  $('konto').addEventListener('click', () => GamesKonto.oeffne());
  GamesKonto.seite(() => {
    const name = GamesKonto.angemeldet();
    $('konto').textContent = name ? 'Konto: ' + name : 'Anmelden';
    ladeFortschritt();
  });
  // Zurück aus einem Spiel, das in einem anderen Tab lief
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ladeFortschritt(); });
})();
