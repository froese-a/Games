// Spielt jedes Level mit jeder möglichen Auswahl an Fähigkeiten, von jedem Wegpunkt aus und ohne einen Treffer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const seite = fs.readFileSync(path.join(__dirname, '..', 'rueckwaertsheld', 'index.html'), 'utf8');
const RH = new Function(seite.match(/<script id="kern">([\s\S]*?)<\/script>/)[1] + '; return RH;')();
const { T, clone, step } = RH;
// Aktionen: Richtung x Springen x Extra ; Entscheidung alle `K` Frames
function actions(ab){ const out=[1,5,0,4,2,6];
  if(ab.includes('A'))out.push(9,13,10); if(ab.includes('F'))out.push(17,16,18); if(ab.includes('H'))out.push(33,37,32,34); return out; }
class Heap{constructor(){this.a=[]}push(k,v){const a=this.a;a.push([k,v]);let i=a.length-1;while(i){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}
 pop(){const a=this.a,r=a[0],l=a.pop();if(a.length){a[0]=l;let i=0;for(;;){let m=i,c=2*i+1;if(c<a.length&&a[c][0]<a[m][0])m=c;c++;if(c<a.length&&a[c][0]<a[m][0])m=c;if(m===i)break;[a[m],a[i]]=[a[i],a[m]];i=m}}return r[1]}get n(){return this.a.length}}
function dyn(s){ const L=s.L,x=s.p.x; if(s.q.length)return true;
  for(let i=0;i<s.e.length;i++) if(s.e[i].hp>0&&Math.abs(s.e[i].x-x)<11*T) return true;
  for(const o of L.pl) if(o.k==='mover'&&Math.abs(o.x-x)<11*T) return true; return false; }
// sucht treffer-freien Weg bis done(s)
function solve(s0,done,opt={}){ let r; // mehrere Anläufe mit anderer Gewichtung
  for(const [tw,yw,rnd,K] of [[.55,.6,24,6],[.2,1.2,40,6],[.9,.3,60,8],[.4,.9,90,5],[.1,2,30,7],[1.1,.8,120,6]]){ r=solve1(s0,done,{tw,yw,rnd,K,max:160000,...opt}); if(r.ok) return r; } return r; }
function solve1(s0,done,{K,max,P=RH.PH,tw,yw,rnd}){ const o0=s0.o.filter(v=>v[0]).length;
  const act=actions(s0.a),heap=new Heap(),seen=new Set(); const L=s0.L; let n=0,best=1e9;
  const key=s=>{const p=s.p;let o='';for(const v of s.o)o+=v[0];return [Math.round(p.x/9),Math.round(p.y/9),Math.round(p.vx/2),Math.round(p.vy/3),p.gr,p.dj,p.ad,p.dash>0,p.dcd>0,p.sh,p.en>>5,p.wd>0,s.pi&12,o,dyn(s)?(s.t/24|0)%10:-1,s.e.map(e=>e.hp).join('')].join()};
  heap.push(0,{s:s0,par:null,a:0});
  while(heap.n&&n<max){ const nd=heap.pop();
    for(const a of act){ const s=clone(nd.s); let bad=0; for(let i=0;i<K&&!bad;i++){ step(s,a,P); if(s.hits>s0.hits||s.dead)bad=1; if(done(s))break; }
      n++; if(bad)continue; const c={s,par:nd,a,t:s.t};
      if(done(s)){ const seq=[]; for(let q=c;q.par;q=q.par) seq.push([q.a,q.s.t-q.par.s.t]); return {ok:1,seq:seq.reverse(),end:s,n}; }
      const k=key(s); if(seen.has(k))continue; seen.add(k); if(s.p.x<best)best=s.p.x;
      heap.push(s.p.x+(s.t-s0.t)*tw+Math.max(0,s.p.y-s0.p.y)*yw+Math.random()*rnd-60*(s.o.filter(v=>v[0]).length-o0),c); } }
  return {ok:0,n,best,tile:((L.W*T-best)/T).toFixed(1)}; }
function combos(k,l=RH.AB){ if(!k)return['']; const r=[]; l.forEach((x,i)=>combos(k-1,l.slice(i+1)).forEach(c=>r.push(x+c))); return r; }

RH.LEVELS.forEach((baue, i) => test(`Level ${i + 1} geht mit jeder Auswahl`, () => {
  const L = baue();
  for (const c of combos(5 - i)) for (let cp = -1; cp < L.cps.length; cp++) {
    const r = solve(RH.start(L, c, cp), (s) => (cp + 1 < L.cps.length ? s.cp > cp : s.won));
    assert.ok(r.ok, `Fähigkeiten [${c}] ab Wegpunkt ${cp + 1}: Schluss bei Kachel ${r.tile} von ${L.W}`);
  }
}));
