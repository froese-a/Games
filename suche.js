// Suche und Filter, ohne Bezug zur Seite, damit sie sich mit "node --test" prüfen lassen.
const Suche = {
  // Groß- und Kleinschreibung sowie Akzente zählen nicht, "ä" und "ae" sind dasselbe
  einfach(text) {
    return text.toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  },
  // Jedes eingegebene Wort muss irgendwo beim Spiel vorkommen
  finde(spiele, eingabe, kategorie) {
    const worte = Suche.einfach(eingabe).split(/\s+/).filter(Boolean);
    return spiele.filter((s) => {
      if (kategorie && !s.kategorien.includes(kategorie)) return false;
      const alles = Suche.einfach([s.name, s.text, s.kategorien.join(' '), s.suchworte || ''].join(' '));
      return worte.every((w) => alles.includes(w));
    });
  },
  kategorien(spiele) {
    return [...new Set(spiele.flatMap((s) => s.kategorien))].sort((a, b) => a.localeCompare(b, 'de'));
  },
};
if (typeof module !== 'undefined') module.exports = Suche;
