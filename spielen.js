(() => {
  const $ = (id) => document.getElementById(id);
  const s = SPIELE.find((x) => x.id === new URLSearchParams(location.search).get('spiel'));
  // Zurück zur Auswahl mit der Suche und dem Filter von vorhin
  try {
    const her = new URL(document.referrer);
    if (her.origin === location.origin && her.searchParams.size && !her.pathname.endsWith('spielen.html')) $('zurueck').href = 'index.html' + her.search;
  } catch { /* direkt geöffnet */ }

  if (!s) { $('fehlt').hidden = false; return; }
  document.title = s.name;
  $('name').textContent = s.name;

  const rahmen = $('spiel');
  rahmen.title = s.name;
  rahmen.hidden = false;
  // Damit die Tasten sofort beim Spiel ankommen
  rahmen.addEventListener('load', () => rahmen.focus());
  rahmen.src = s.adresse;

  // Auf dem iPhone gibt es kein Vollbild für Seiten, dort bleibt der Knopf weg
  if (document.fullscreenEnabled) {
    $('voll').hidden = false;
    $('voll').addEventListener('click', () => rahmen.requestFullscreen().then(() => rahmen.focus()).catch(() => {}));
  }
})();
