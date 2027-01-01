// Figur „Töne“: Glasklänge zu den Ereignissen der Fahrt
function spiele(laut, hoch) { lautstaerke(laut * TonAn); tonhoehe(hoch); }
wenn('flagge', () => { verstecke(); });
wenn('Stein', () => { spiele(55, 10 * Leiter[Steine % 8 + 1]); klang('kristall'); });
wenn('Scheibe', () => { spiele(80, 0); klang('klirr'); });
wenn('Bruch', () => { spiele(45, 40); klang('klirr'); });
wenn('Riss', () => { spiele(45, 0); klang('riss'); });
wenn('Feder', () => { spiele(80, 0); klang('feder'); });
wenn('Bewegt', () => { spiele(45, 0); klang('glocke'); });
wenn('Schub', () => { spiele(70, 0); klang('schub'); });
wenn('Salto', () => { spiele(75, 0); klang('salto'); });
wenn('Landung', () => { spiele(60, 0); klang('landung'); });
wenn('Sturz', () => { spiele(100, -40); klang('klirr'); });
wenn('Ziel', () => { spiele(90, 0); klang('ziel'); });
wenn('Tipp', () => { spiele(40, 0); klang('riss'); });
