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

  const PFEIL = '<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1 2.2v11.6a1.2 1.2 0 0 0 1.8 1l9.6-5.8a1.2 1.2 0 0 0 0-2L2.8 1.2A1.2 1.2 0 0 0 1 2.2z"/></svg>';

  function karte(s, n) {
    const titel = el('h2', {}, el('a', { href: s.adresse, target: '_blank', rel: 'noopener', ariaLabel: s.name + ', öffnet in einem neuen Tab' }, s.name));
    const merkmale = el('p', { className: 'merkmale' }, s.kategorien.join(', '));
    if (s.alter) merkmale.prepend(el('b', {}, s.alter), ' ');
    const spielen = el('span', { className: 'spielen', ariaHidden: 'true', innerHTML: PFEIL });
    spielen.append('Spielen');
    const li = el('li', {},
      el('div', { className: 'bild' },
        el('img', { className: 'licht', src: s.bild, alt: '', width: 960, height: 600 }),
        el('div', { className: 'rahmen' }, el('img', { src: s.bild, alt: s.bildtext, width: 960, height: 600 }))),
      el('div', { className: 'info' }, titel, spielen, el('div', { className: 'text' }, el('p', {}, s.text), merkmale)));
    li.style.setProperty('--n', n);
    li.style.viewTransitionName = s.id;
    return li;
  }
  // Jede Karte gibt es nur einmal, sonst liefen ihre Animationen bei jeder Änderung neu an
  const karten = new Map(SPIELE.map((s, n) => [s.id, karte(s, n)]));

  function zeigeStand(s) {
    const text = karten.get(s.id).querySelector('.text');
    text.querySelector('.stand')?.remove();
    const stand = fortschritt[s.fortschrittVon || s.id];
    if (stand) text.append(el('p', { className: 'stand' }, 'In deinem Konto: ', el('b', {}, stand)));
  }

  for (const k of ['', ...kategorien]) {
    const knopf = el('button', { type: 'button' }, k || 'Alle');
    knopf.dataset.kategorie = k;
    knopf.addEventListener('click', () => { kategorie = k; gleitend(zeige); });
    $('filter').append(knopf);
  }

  function zeige() {
    const treffer = Suche.finde(SPIELE, $('suche').value, kategorie);
    const neu = treffer.map((s) => karten.get(s.id));
    if (neu.length !== $('liste').children.length || neu.some((li, i) => li !== $('liste').children[i])) $('liste').replaceChildren(...neu);
    SPIELE.forEach(zeigeStand);
    $('leer').hidden = treffer.length > 0;
    $('anzahl').textContent = treffer.length === 1 ? '1 Spiel' : `${treffer.length} Spiele`;
    for (const b of $('filter').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.kategorie === kategorie);
    inAdresse();
    schiebePille();
  }

  function schiebePille() {
    const b = $('filter').querySelector('[aria-pressed=true]'), p = $('pille').style;
    p.width = b.offsetWidth + 'px';
    p.height = b.offsetHeight + 'px';
    p.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
  }
  addEventListener('resize', schiebePille);
  document.fonts?.ready.then(schiebePille);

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

  $('liste').className = 'auftakt';
  setTimeout(() => { $('liste').className = ''; }, 2200);

  // Das Spiel im Blick leuchtet: mit der Maus das unter dem Zeiger, sonst das in der Mitte des Bildschirms
  const vorn = (li, an) => li.classList.toggle('vorn', an);
  if (matchMedia('(hover: hover)').matches) {
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
    for (const li of karten.values()) {
      const bild = li.querySelector('.bild');
      li.addEventListener('pointerenter', () => vorn(li, true));
      li.addEventListener('pointermove', (e) => {
        if (ruhig.matches) return;
        const r = li.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = Math.min(1, (e.clientY - r.top) / bild.offsetHeight);
        for (const [k, v] of [['--kippy', (x - .5) * 9 + 'deg'], ['--kippx', (.5 - y) * 7 + 'deg'], ['--mx', x * 100 + '%'], ['--my', y * 100 + '%']]) bild.style.setProperty(k, v);
      });
      li.addEventListener('pointerleave', () => { vorn(li, false); bild.removeAttribute('style'); });
      li.addEventListener('focusin', () => vorn(li, true));
      li.addEventListener('focusout', () => vorn(li, false));
    }
  } else {
    const blick = new IntersectionObserver((alle) => { for (const e of alle) vorn(e.target.parentNode, e.isIntersecting); }, { rootMargin: '-38% 0px -46%' });
    for (const li of karten.values()) blick.observe(li.querySelector('.bild'));
  }

  // Anmeldung, gilt für alle Spiele
  async function ladeFortschritt() {
    fortschritt = await GamesKonto.fortschritt();
    zeige();
  }
  async function zeigeAdmin() {
    try { $('admin').hidden = !await GamesKonto.rolle(); } catch { /* kein Netz: bleibt, wie es ist */ }
  }
  $('konto').addEventListener('click', () => GamesKonto.oeffne());
  GamesKonto.seite(() => {
    const name = GamesKonto.angemeldet();
    $('konto').textContent = name ? 'Konto: ' + name : 'Anmelden';
    ladeFortschritt();
    zeigeAdmin();
  });
  // Zurück aus einem Spiel, das in einem anderen Tab lief
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ladeFortschritt(); });
})();
