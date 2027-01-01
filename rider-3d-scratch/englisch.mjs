// Das fertige Scratch-Projekt ist englisch. Der Quelltext in programm/ bleibt deutsch,
// hier steht für jeden Namen und jeden Text die Übersetzung. Fehlt einer, bricht der Bau ab.
const paare = (t) => Object.fromEntries(t.trim().split(/\s+/).map((p) => p.split(':')));

const NAMEN = paare(`
Seite:Page Aktion:Action Gas:Throttle Testlauf:TestMode Strecke:Track Welt:World Level:Level Offen:Unlocked Endlos:Endless Punkte:Score Stand:ShownScore Steine:RunCrystals Salti:Flips Kristalle:Crystals Rekord:Record Neu:IsNewRecord Tot:Crashed Gewonnen:Won Weit:Progress TonAn:SoundOn Rad:MyColor Probe:PreviewColor Modell:Vehicle MeinModell:MyVehicle Farbton:Hue NeonRad:VehicleNeon Tipp:Hint Ruf:Shout RufPlus:ShoutBonus Code:Code CodeGut:CodeValid RadX:VehicleX RadY:VehicleY RadGross:VehicleSize RadWinkel:VehicleAngle RadNeigung:VehicleLean RadDa:VehicleVisible
mx:posX my:posY mz:posZ mw:angle mv:speed bahn:piece seg:segment ms:distance boden:onGround dreh:spin gedreht:totalSpin luft:airTime nick:pitch nv:pitchSpeed mh:slope druck:suspension dv:suspensionSpeed zeit:time nr:id von:firstPiece bis:lastPiece versatz:pieceOffset punktVersatz:pointOffset ziel:finishX zielY:finishY serie:combo tiefe:deathY scheibeNr:paneIndex tippNr:hintIndex
wx:mapX wz:mapZ ww:mapAngle seit:since plus:bonus bvx:pieceVX bvy:pieceVY bvw:pieceSpin vorX:prevDX vorY:prevDY vorD:prevTilt schwung:seesawSpeed kx:camX ky:camY kz:camZ blickX:lookX blickZ:lookZ blickY:camHeight blickV:camVelocity zurueck:camBack seite:camSide ueber:camUp brenn:focalLength yaw:yaw dt:deltaTime kreis:inLoop wackeln:shake weich:smooth
vorherD:lastDepth vorherS:lastSide vorherY:lastY vorherN:lastN len:length bahnen:lanes br:laneWidth farbe:color grundY:groundY grundH:groundSlope grundDa:groundFound uhr:clock danach:endTimer sperre:waitRelease schritte:steps letzte:lastVisible tippZeit:hintTime steinNr:crystalIndex neig:lean hub:temp1 wo:temp2 klingel:temp3 probiert:tries tippStufe:tutorialStep rufZeit:shoutTime nah:isNear vorher:lastTimer SICHT:viewDistance lahm:slowness blitz:flash an:visible name:name geist:ghost feld:field stelle:digit was:text gross:size links:alignLeft
PunktX:PointX PunktY:PointY PunktZ:PointZ PunktS:PointDistance PunktH:PointSlope PunktK:PointCurve PunktArt:PointType BahnVon:PieceFirstPoint BahnBis:PieceLastPoint BahnX0:PieceStartX BahnX1:PieceEndX BahnEnde:PieceMaxX BahnArt:PieceType BahnMitteX:PiecePivotX BahnMitteY:PiecePivotY BahnA:PieceA BahnB:PieceB BahnC:PieceC BahnPhase:PiecePhase BahnBruch:PieceBreaks BahnSchub:PieceBoost BahnHub:PieceLift BahnStueckVon:PieceFirstPart BahnStueckBis:PieceLastPart StueckVon:PartFirstPoint StueckBis:PartLastPoint
LevelBahnVon:LevelFirstPiece LevelBahnBis:LevelLastPiece LevelZiel:LevelFinishX LevelZielY:LevelFinishY LevelWelt:LevelWorld LevelSteinVon:LevelFirstCrystal LevelSteinBis:LevelLastCrystal LevelScheibeVon:LevelFirstPane LevelScheibeBis:LevelLastPane LevelSperreVon:LevelFirstHazard LevelSperreBis:LevelLastHazard LevelTippVon:LevelFirstHint LevelTippBis:LevelLastHint
SteinX:CrystalX SteinY:CrystalY ScheibeX:PaneX ScheibeY:PaneY SperreArt:HazardType SperreX:HazardX SperreY:HazardY SperreRadius:HazardRadius SperreHub:HazardTravel SperreTempo:HazardSpeed SperrePhase:HazardPhase TippX:HintX TippName:HintName WegX:PathX WegZ:PathZ NeonA:NeonA NeonB:NeonB GlasTon:GlassColors KantenTon:EdgeColors SaeulenTon:PillarHues ScheibenTon:PaneHues RadTon:VehicleHues RadNeon:VehicleNeonColors FarbePreis:ColorPrice ModellPreis:VehiclePrice FarbeDa:ColorOwned ModellDa:VehicleOwned Kennt:SeenHints Leiter:Scale SaeuleWo:PillarOffset SaeuleSeite:PillarSide SaeuleBild:PillarShape SaeuleFarbe:PillarColor BildNr:AngleCostume KnopfX:ButtonX KnopfY:ButtonY
zdx:nowDX zdy:nowDY zdreh:nowTilt zber:touchedAt zweg:isGone zseg:nowSegment KarteX:PointMapX KarteZ:PointMapZ QuerX:PointSideX QuerZ:PointSideZ LX:LeftX LY:LeftY RX:RightX RY:RightY Mass:PointScale Tiefe:PointDepth Da:PointVisible SteinWeg:CrystalTaken ScheibeWeg:PaneBroken SpurX:TrailX SpurY:TrailY SpurZ:TrailZ TX:ShardX TY:ShardY TZ:ShardZ TVX:ShardVX TVY:ShardVY TVZ:ShardVZ TZeit:ShardTime TGross:ShardSize TFarbe:ShardHue TBild:ShardShape Laenge:FieldDigits`);

const BLOECKE = paare(`
rund:normalizeAngle weg:pathAt lege:movePoint stuetze:wheelSupport ladeStrecke:loadTrack setzeAufBahn:placeOnTrack stelle:trackPoint sanft:easeInOut bewege:movePiece beruehre:touchPiece schritt:physicsStep splitter:spawnShards hebeAb:takeOff fahre:driveOnTrack fliege:fly sammle:collectItems nicke:pitchWheels pruefeBahn:checkLanding stuerze:crash lande:land rufe:showShout trifft:checkHazard sperreLage:hazardPosition maleSplitter:drawShards auge:projectPoint ort:projectTrackPoint kamera:updateCamera stiftmodus:penMode maleHimmel:drawBackground saeule:drawPillar rechne:projectPiece trage:storePoint schiene:drawRail flaeche:drawGlass sprossen:drawRungs mische:mixColor maleBahn:drawPiece pfeile:drawArrows strich:drawLine3D stab:drawBeam gestell:drawSupports malePfosten:drawHazard maleWind:drawUpdraft hilft:applyHelper maleSpur:drawTrail maleDinge:drawItems male:drawFrame faerbe:setColor menue:openMenu starte:startRun beende:endRun hinweis:updateHints kaufe:buy baueCode:makeCode liesCode:readCode tue:doAction rechneBild:runFrame sichtbar:checkVisible verteile:makeClones welcher:chooseText wohin:choosePosition inhalt:chooseNumber spiele:setSound`);

const EINGABEN = paare(`
nummer:index winkel:angle gas:throttle stelleS:distance neigung:slope grund:reason name:name wieviel:bonus anzahl:count breit:spread schnell:speed vorwaerts:forward hoch:up gross:size ton:color bild:shape platz:slot tief:depth quer:side rechts:right start:start ende:end dick:width tiefer:lower anteil:factor dazu:add eingabe:input was:action laut:volume`);

// Nachrichten, Kostüme, Klänge, Seiten und Figuren
const WORTE = { ...paare(`
Riss:Crack Bewegt:Moved Bruch:Shatter Ziel:Finish Schub:Boost Salto:Flip Landung:Landing Feder:Bounce Sturz:Crash Stein:Crystal Scheibe:Glass Tipp:Click Welt:NewWorld Aufbau:Setup Bild:Frame
fahrt:ride menue:menu start:start ende:end garage:garage code:code halt:pause falsch:wrongcode salto:flip scheibe:glass scherbe:shard klein:tiny gross:big sonne:sun saeule:pillar walze:roller stein:crystal tor:gate fleck:spot schleier:overlay himmel:sky knopf:button titel:title pause:paused geschafft:complete grund:reason welt:world farbe:color rekord:record level:level modell:vehicle punkte:score kristall:gem plus:plus z:digit balken:bar
klirr:shatter riss:crack feder:bounce glocke:bell schub:boost landung:landing ziel:finish motor:engine musik:music
wippe:seesaw trampolin:trampoline kipprampe:launcher propeller:propeller riesenrad:ferriswheel bruchglas:breakingglass faehre:ferry fluegel:blades pendel:pendulum sperre:hazardroller steil:steep deckel:lowroller zugbruecke:drawbridge sinkplatten:sinkingplates schaukel:swing wind:updraft ringe:rings zweiwege:twopaths
Klinge:Blade Kreuzer:Cruiser Buggy:Buggy Stage:Stage Fahrt:Game Fahrzeug:Vehicle Farbschleier:ColorOverlay Fortschritt:ProgressBar Knopf:Button Schrift:Text Ziffer:Digit Töne:Sounds Motor:Engine Musik:Music`),
'Dein Code (15 Ziffern):': 'Your code (15 digits):', x: 'x', '+': '+', '': '' };

// Alles, was im Spiel zu lesen ist (zeichnen.js)
export const TEXTE = {
  Garage: 'Garage', Pause: 'Paused', 'Dein Code': 'Your code', Geschafft: 'Complete!', 'Auf dem Dach gelandet': 'Landed upside down', 'An der Kante zerschellt': 'Hit the edge', 'In die Tiefe gefallen': 'Fell into the deep', 'In Rot gefahren': 'Hit a red hazard', Level: 'Level', Punkte: 'Score', 'Neuer Rekord': 'New record',
  Neonbucht: 'Neon Bay', Tiefsee: 'Deep Sea', Lavaglut: 'Lava Glow', Polarnacht: 'Polar Night',
  Eisblau: 'Ice Blue', Smaragd: 'Emerald', Bernstein: 'Amber', Kobalt: 'Cobalt', Rubin: 'Ruby', Amethyst: 'Amethyst', Limette: 'Lime', Prisma: 'Prism', Klinge: 'Blade', Kreuzer: 'Cruiser', Buggy: 'Buggy',
  Salto: 'Flip', Doppelsalto: 'Double flip', Dreifachsalto: 'Triple flip', Megasalto: 'Mega flip', Perfekt: 'Perfect', 'Salto, perfekt': 'Perfect flip', 'Doppelsalto, perfekt': 'Perfect double flip', 'Dreifachsalto, perfekt': 'Perfect triple flip', 'Megasalto, perfekt': 'Perfect mega flip', 'Durchs Glas': 'Through the glass',
  'Wippe: Über die Mitte, dann kippt sie': 'Seesaw: ride past the middle to tip it', 'Trampolin: Zeit für einen Salto': 'Trampoline: time for a flip', 'Diese Bahn schleudert dich hoch': 'This track launches you into the air', 'Drehende Balken: Einfach weiter Gas geben': 'Spinning beams: just keep going', 'Gondel: Gas loslassen und mitfahren': 'Gondola: let go and ride along', 'Bruchglas: Nicht stehen bleiben': "Breaking glass: don't stop", 'Fähre: Gas loslassen und mitfahren': 'Ferry: let go and ride along', 'Rote Flügel: Abwarten, dann durch': 'Red blades: wait, then go', 'Pendel: Abwarten, dann durch': 'Pendulum: wait, then go', 'Rote Walze: Abwarten, dann durch': 'Red roller: wait, then go', 'Steil nach oben: Hier hilft nur ein Salto': 'Straight up: only a flip will save you', 'Tiefe Walze: Langsam springen': 'Low roller: jump slowly',
  'Zugbrücke: Sie senkt sich, wenn du kommst': 'Drawbridge: it lowers as you approach', 'Diese Platten sinken: Nicht stehen bleiben': "Sinking plates: don't stop", 'Schaukel: Gas loslassen und mitschwingen': 'Swing: let go and swing across', 'Luftstrom: Spring hinein, er trägt dich': 'Updraft: jump in and it carries you', 'Spring durch die Ringe, sie geben Schwung': 'Jump through the rings for a boost', 'Zwei Wege: Schnell springen führt nach oben': 'Two paths: jump fast to reach the top one',
  'Halten, um Gas zu geben': 'Hold to accelerate', 'In der Luft halten: Salto. Loslassen: gerade landen': 'In the air, hold to flip. Let go to land', 'Dieser Code stimmt nicht': "That code isn't right",
  Fahren: 'Ride', Endlos: 'Endless', Code: 'Code', 'Ton an': 'Sound on', 'Ton aus': 'Sound off', Kaufen: 'Buy', Nehmen: 'Use', Zurück: 'Back', Weiter: 'Continue', Menü: 'Menu', Nochmal: 'Try again', 'Code eingeben': 'Enter code',
};

export const KOMMENTAR = `Rider 3D

Controls: mouse, finger or space bar. On the ground, hold to accelerate. In the air, hold to flip.

Game: physics and the 3D view, drawn with the pen
Vehicle: pre-rendered glass models
ColorOverlay: tints the whole picture
Button, Text, Digit: menus`;

const hole = (buch, wort, was) => { if (Object.hasOwn(buch, wort)) return buch[wort]; throw new Error(`Übersetzung fehlt (${was}): ${wort}`); };
const variable = (n) => (Object.hasOwn(NAMEN, n) ? NAMEN[n] : /^([a-z]{1,2}\d?)$/.test(n) ? n : hole(NAMEN, n, 'Variable'));
const eingabe = (n) => (/^[a-z]\d?$/.test(n) ? n : hole(EINGABEN, n, 'Eingabe'));
// „himmel1“ und „Klinge -44°“ bestehen aus Wort und Zahl
export const wort = (t) => { const [, w, z] = String(t).match(/^(.*?)( -?\d+°|\d*)$/s); return w === '' ? String(t) : hole(WORTE, w, 'Wort') + z; };
const wert = (x) => (typeof x === 'string' && Number.isNaN(Number(x)) ? wort(x) : x);

export function uebertrage(targets) {
  for (const t of targets) {
    const arten = (o) => { for (const v of Object.values(o)) { v[0] = variable(v[0]); v[1] = Array.isArray(v[1]) ? v[1].map(wert) : wert(v[1]); } };
    t.name = wort(t.name); arten(t.variables); arten(t.lists);
    for (const id of Object.keys(t.broadcasts)) t.broadcasts[id] = wort(t.broadcasts[id]);
    for (const k of [...t.costumes, ...t.sounds]) k.name = wort(k.name);
    for (const b of Object.values(t.blocks)) {
      for (const [f, v] of Object.entries(b.fields)) {
        if (f === 'VARIABLE' || f === 'LIST') v[0] = variable(v[0]);
        else if (f === 'VALUE' && b.opcode.startsWith('argument_')) v[0] = eingabe(v[0]);
        else if (['BROADCAST_OPTION', 'COSTUME', 'BACKDROP', 'SOUND_MENU'].includes(f)) v[0] = wort(v[0]);
      }
      for (const e of Object.values(b.inputs)) for (const p of e) if (Array.isArray(p)) { if (p[0] === 12) p[1] = variable(p[1]); else if (p[0] === 11) p[1] = wort(p[1]); else if (p[0] === 10) p[1] = wert(p[1]); }
      const m = b.mutation;
      if (m?.proccode) { const [n, ...rest] = m.proccode.split(' '); m.proccode = [hole(BLOECKE, n, 'Block'), ...rest].join(' '); }
      if (m?.argumentnames) m.argumentnames = JSON.stringify(JSON.parse(m.argumentnames).map(eingabe));
    }
  }
  // Doppelte Namen würden im Editor verwirren oder Kostüme vertauschen
  const einmal = (l, was) => { const d = l.find((n, i) => l.indexOf(n) !== i); if (d) throw new Error(`Doppelt (${was}): ${d}`); };
  const namen = (t) => [...Object.values(t.variables), ...Object.values(t.lists)].map((v) => v[0]);
  for (const t of targets) { einmal([...namen(targets[0]), ...(t.isStage ? [] : namen(t))], t.name); einmal(t.costumes.map((k) => k.name), t.name); einmal(t.sounds.map((k) => k.name), t.name); }
}
