/* Copie du gabarit, avec des retouches pour l'appli (liste dans le README). */
/* Moteur partagé des dossiers de sortie CAF Annecy. Données : window.DOS (voir data.js). Ne pas modifier par dossier. */
(()=>{
const D=window.DOS,R=D.raids,multi=R.length>1,$=s=>document.querySelector(s),main=$('#main');
D.mat=D.mat||[];D.coll=D.coll||[];R.forEach(r=>{r.heb=r.heb||{};r.tr=r.tr||{};r.bud=r.bud||{km:0,toll:0};r.bul=r.bul||[];r.days=r.days||[];r.days.forEach(d=>{d.diff=d.diff||[]})});
const nf=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const A=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const lsg=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},lss=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
/* textes rédigés par l'IA : signalés par ✦ et un filet pointillé. D.humain = champs relus ou écrits à la main, sans marque (ex. ['rep','aval']) */
/* origine de chaque bloc : 4 marques fixes. Le texte de la bulle est lu par choix-final.js (data-tip) */
const OGI={src:'<ellipse cx="8" cy="3.600" rx="5.500" ry="2.200"/><path d="M2.500 3.600v8.800c0 1.200 2.500 2.200 5.500 2.200s5.500-1 5.500-2.200V3.600M2.500 8c0 1.200 2.500 2.200 5.500 2.200s5.500-1 5.500-2.200"/>',cal:'<rect x="3" y="1.500" width="10" height="13" rx="1.500"/><path d="M5.500 4.500h5M5.500 8h.01M8 8h.01M10.500 8h.01M5.500 11.200h.01M8 11.200h.01M10.500 11.200h.01"/>',ter:'<path d="M1.500 13.500L6.300 4l3 5.500L11 7l3.500 6.500z"/>'};
const OGT={src:['Source','Repris d\'un site, d\'un bulletin officiel, d\'un topo ou d\'une base de données.'],cal:['Calcul','Calculé par l\'ordinateur avec une méthode fixe.'],ia:['IA','Texte rédigé par l\'IA, à relire.'],ter:['Terrain','Mesuré ou observé sur place : station de neige, sortie, gardien.']};
const og=window.og=(k,mot=1,t)=>`<span class="og og-${k}${k==='ia'?' ia-m':''}" tabindex="0" role="img" aria-label="${OGT[k][0]}. ${(t||OGT[k][1]).replace(/"/g,'&quot;')}" data-tip="${OGT[k][0]} : ${(t||OGT[k][1]).replace(/"/g,'&quot;')}">${k==='ia'?'✦':`<svg viewBox="0 0 16 16" aria-hidden="true">${OGI[k]}</svg>`}${mot?` ${OGT[k][0]}`:''}</span>`;
const IAM=og('ia'),hum=k=>(D.humain||[]).includes(k);
const ia=(k,h,tag='div')=>!h?'':hum(k)?h:`<${tag} class="ia">${h}</${tag}>`,iam=k=>hum(k)?'':IAM;
const iaOff=()=>lsg('dossier-ia-off',false),iaSet=v=>document.documentElement.toggleAttribute('data-ia-off',v);iaSet(iaOff());
const IAL=()=>D.sansIA?'':`<div class="ia-l"><span class="ogs" aria-label="Origine des blocs">${['src','cal','ter','ia'].map(k=>og(k)).join('')}</span><label><input type="checkbox" id="iaoff"${iaOff()?' checked':''}> Masquer les textes IA</label><span class="ia-n">Difficultés, replis et conseils rédigés par l'IA ne sont plus affichés.</span></div>`;
const kmS=k=>typeof k==='number'?String(k).replace('.',','):k;
const RIDGE='<svg class="ridge" viewBox="0 0 1200 150" preserveAspectRatio="none" aria-hidden="true"><path class="r1" d="M0 150 L0 71 L24 65 L48 68 L72 64 L92 59 L112 52 L132 47 L156 49 L180 46 L204 53 L224 45 L244 41 L264 42 L288 50 L312 47 L336 55 L356 64 L376 74 L396 76 L416 77 L436 85 L456 82 L480 79 L504 65 L528 60 L552 53 L576 51 L600 50 L624 49 L648 56 L672 57 L696 52 L720 49 L744 44 L768 37 L792 37 L816 37 L832 39 L848 41 L864 46 L884 41 L904 35 L924 33 L944 40 L964 41 L984 49 L1008 47 L1032 49 L1056 43 L1080 46 L1104 59 L1128 59 L1152 61 L1176 67 L1200 68 L1200 150 Z"/><path class="r2" d="M0 150 L0 95 L24 92 L48 85 L72 85 L92 80 L112 70 L132 62 L156 63 L180 69 L204 70 L224 65 L244 59 L264 54 L288 64 L312 66 L336 73 L356 79 L376 94 L396 102 L416 109 L436 110 L456 110 L480 99 L504 92 L528 80 L552 75 L576 67 L600 65 L624 65 L648 74 L672 76 L696 68 L720 63 L744 58 L768 51 L792 51 L816 48 L832 55 L848 58 L864 60 L884 52 L904 47 L924 42 L944 52 L964 60 L984 64 L1008 59 L1032 57 L1056 56 L1080 63 L1104 71 L1128 78 L1152 78 L1176 85 L1200 90 L1200 150 Z"/></svg>';
const TZ=D.tz||'Europe%2FParis';
const MBU=m=>`https://www.meteoblue.com/fr/meteo/semaine/${m[1].toFixed(3)}N${m[2].toFixed(3)}E${m[3]}_${TZ}`;
const LT=[['heb','Hébergements'],['trans','Transport'],['meteo','Météo & avalanches'],['mat','Matériel & vivres'],['bud','Budget']];
const LS={heb:'Nuit par nuit, contacts, ce qu\'il reste à faire',trans:'Accès, retour, points d\'attention',meteo:'Meteoblue aux passages clés, bulletins',mat:'Secours, liste à cocher, collectif, repas',bud:'Calculateur, frais communs, demi-pensions'};
const href=(r,pg)=>'#'+[multi?r.id:'',pg==='home'?'':pg].filter(Boolean).join('/');
const parse=()=>{const p=(location.hash.slice(1)||'').split('/');if(!multi)p.unshift(R[0].id);const r=R.find(x=>x.id===p[0]);return{r,pg:r?(p[1]||'home'):'top'}};
const col=c=>c&&c.startsWith('--')?`var(${c})`:c||'var(--a)';
const MC={'--a':'#0033e6','--b':'#00745e','--c':'#8a12b3','--d':'#c24d00'},mc=c=>MC[c||'--a']||c;
/* ---------- cartes ---------- */
const proj=m=>m.z?(la,lo)=>{const n=256*2**m.z,s=Math.sin(la*Math.PI/180);return[(lo+180)/360*n-m.x0,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n-m.y0]}:(la,lo)=>[(lo-m.b[2])/(m.b[3]-m.b[2])*m.w,m.h-(la-m.b[0])/(m.b[1]-m.b[0])*m.h];
const mapFig=(m,cap)=>{const P=proj(m),sw=m.sw||Math.max(m.w,700)/180,fs=m.fs||Math.max(m.w,700)/43;
 const L=(m.tracks||[]).map(t=>{const pt=t.pts.map(p=>P(p[0],p[1]).map(v=>v.toFixed(1)).join(',')).join(' ');return`<g class="trk" data-c="${t.c||'--a'}"><polyline points="${pt}" fill="none" stroke="#fff" stroke-width="${sw*2.2}" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/><polyline points="${pt}" fill="none" stroke="${mc(t.c)}" stroke-width="${sw*1.15}" stroke-linejoin="round" stroke-linecap="round" ${t.dash?`stroke-dasharray="${t.dash}"`:''}/></g>`}).join('');
 const T=(m.pins||[]).map(([la,lo,n,side])=>{const[x,y]=P(la,lo);if(x<0||y<0||x>m.w||y>m.h)return'';const l=side?side==='l':x>m.w-fs*9;return`<circle cx="${x}" cy="${y}" r="${fs/3}" fill="#fff" stroke="#14212b" stroke-width="${fs/7}"/>${n?`<text x="${l?x-fs/2:x+fs/2}" y="${y+fs/3}" text-anchor="${l?'end':'start'}" font-size="${fs}" font-weight="600" fill="#14212b" stroke="#fff" stroke-width="${fs/7}" stroke-opacity=".9" paint-order="stroke">${n}</text>`:''}`}).join('');
 return`<figure class="mapf" data-w="${m.w}">${cap?`<figcaption>${cap}</figcaption>`:''}${m.zoom?'<div class="seg"><button data-z="fit" class="on">Ajuster</button><button data-z="1">100 %</button><button data-z="1.6">160 %</button></div>':''}<div class="dscroll"><div class="mapb${m.img?'':' sch'}" style="aspect-ratio:${m.w}/${m.h}">${m.img?`<img src="${/^(blob|data):/.test(m.img)?m.img:`cartes/${m.img}`}" alt="Carte ${cap||''}" loading="lazy">`:''}<svg viewBox="0 0 ${m.w} ${m.h}">${L}${T}</svg></div></div></figure>`};
const legend=l=>l&&l.length?`<div class="legend">${l.map(([c,d,t])=>`<span><i style="border-color:${mc(c)};${d?'border-top-style:dashed':''}"></i>${t}</span>`).join('')}</div>`:'';
const SLC=v=>v>=45?'#7b3fa0':v>=40?'#d32f2f':v>=35?'#f08c00':v>=30?'#e0b800':null;
const drawProf=el=>{const P=JSON.parse(el.dataset.prof),PS=JSON.parse(el.dataset.pas||'[]'),W=el.clientWidth,H=el.clientHeight;if(!W||!P.length)return;const det=P[0].length>2,l=44,rr=10,t=det?18:12,b=det?44:26,km=P[P.length-1][0];let a=Math.floor(Math.min(...P.map(p=>p[1]))/500)*500,z=Math.ceil(Math.max(...P.map(p=>p[1]))/500)*500;if(z===a)z+=500;
 const x=k=>l+k/km*(W-l-rr),y=v=>t+(z-v)/(z-a)*(H-t-b);let g='';for(let v=a;v<=z;v+=500)g+=`<line x1="${l}" x2="${W-rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text class="ax" x="${l-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
 const st=km>8?2:1;for(let k=0;k<=km;k+=st)g+=`<text class="ax" x="${x(k)}" y="${H-6}" text-anchor="middle">${k} km</text>`;
 const pts=P.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ');let s='',bd='';
 if(det){const sy=H-b+6,sh=12;for(let i=1;i<P.length;i++){const c=SLC(P[i][2]),x0=x(P[i-1][0]),x1=x(P[i][0]);if(c){s+=`<line x1="${x0.toFixed(1)}" y1="${y(P[i-1][1]).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y(P[i][1]).toFixed(1)}" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>`}
  bd+=`<rect x="${x0.toFixed(1)}" y="${sy}" width="${Math.max(.6,x1-x0).toFixed(1)}" height="${sh}" fill="${c||'color-mix(in srgb,var(--sky2) 25%,transparent)'}"/>`}
  bd+=`<text class="ax" x="${l-6}" y="${sy+10}" text-anchor="end">pente</text>`;
  PS.forEach(p=>{const x0=x(p.km0),x1=Math.max(x(p.km1),x0+3);g+=`<rect x="${x0.toFixed(1)}" y="${t}" width="${(x1-x0).toFixed(1)}" height="${(H-b-t).toFixed(1)}" fill="color-mix(in srgb,var(--${p.niv==='info'?'sky2':p.niv}) 14%,transparent)"/><text x="${((x0+x1)/2).toFixed(1)}" y="${t-5}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${p.n}</text>`})}
 el.innerHTML=`<svg>${g}<polygon points="${x(0)},${y(a)} ${pts} ${x(km)},${y(a)}" fill="color-mix(in srgb,var(--sky2) 18%,transparent)"/><polyline points="${pts}" fill="none" stroke="var(--sky)" stroke-width="2.5" stroke-linejoin="round"/>${s}${bd}</svg>`};
/* pente tenue : la plus forte pente gardée sur 100 m de trace d'affilée, pour écarter les pointes isolées */
window.tenue=d=>{const P=d.prof||[];if(!P[0]||P[0].length<3)return null;let b=null;for(let i=0,k=0;i<P.length;i++){while(k<P.length-1&&P[k][0]-P[i][0]<.0999)k++;if(P[k][0]-P[i][0]<.0999)break;const v=Math.min(...P.slice(i,k+1).map(q=>q[2]));if(!b||v>b.v)b={v,km:(P[i][0]+P[k][0])/2,z:P[(i+k)>>1][1]}}
 if(!b)return null;const p=((d.ter||{}).pas||[]).find(x=>b.km>=x.km0-.05&&b.km<=x.km1+.05);return{v:Math.round(b.v),z:b.z,or:p&&p.or}};
const OFR={N:'N',NE:'NE',E:'E',SE:'SE',S:'S',SW:'SO',W:'O',NW:'NO'};
const kmF=v=>String(v.toFixed(1)).replace('.',',');
const pasCard=d=>{const T=d.ter;if(!T)return'';const ps=T.pas||[];
 return`<div class="card pas"><h3>Passages délicats ${og('cal')}</h3><p style="margin:0">${(t=>t?`Pente tenue sur 100 m ≈ <b>${t.v}°</b> · pointe ${T.max}°`:`Pente max ≈ <b>${T.max}°</b>`)(tenue(d))} · trace à 30° et plus : ${T.p30} %</p>${ps.length?`<ol class="pasl">${ps.map(p=>`<li><span class="pb ${p.niv}">${p.n}</span><span><b>${p.max}°</b>, versant ${OFR[p.or]||p.or} · ${nf(p.z0)}–${nf(p.z1)} m · ≈ ${p.long} m <span class="small">(km ${kmF(p.km0)})</span>${p.zone>=p.max+4?`<br><span class="small">Pente plus raide juste à côté de la trace : ${p.zone}°.</span>`:''}${p.cl!=null?`<br><span class="small">Carte officielle des pentes : ${p.cl?p.cl>=45?'plus de 45°':`${p.cl}–${p.cl+5}°`:'moins de 30°'}.</span>`:''}${p.note?`<br>${p.note}`:''}</span></li>`).join('')}</ol>`:'<p class="small" style="margin:6px 0 0">Aucun passage à 35° ni long passage à 30° sur la trace.</p>'}
 <p class="small" style="margin:8px 0 0">${T.src}</p></div>`};
/* ---------- secours ---------- */
const SV={tel:['ok','Téléphone'],tel_limite:['warn','Téléphone limité'],radio:['blue','Radio'],balise:['hot','Balise satellite'],hors_zone:['hot','Hors zone']};
const ORD=Object.keys(SV);
const secBlock=s=>{const[c,l]=SV[s.code]||['warn',s.code];const rad=s.radio||'';
 return`<div class="card sec"><h3>Alerte des secours ${og('cal')} <span class="pill ${c}">${l}</span></h3><p>${s.verdict}</p><p>${s.materiel}</p>
 ${s.pct_tel_aucun!=null?`<p class="small">Sans réseau : ${Math.round(s.pct_tel_aucun)} % du parcours, plus longue zone blanche ${String(s.plus_long_sans_tel_km).replace('.',',')} km.</p>`:''}
 ${rad.includes('GRA')&&(s.relais_gra_a_declencher||[]).length?`<h3 style="font-size:16px">Relais GRA à sélectionner</h3><ol class="l">${s.relais_gra_a_declencher.map(x=>`<li>${x.nom} : canal « ${x.canal} », ${String(x.distance_km??x.km??'').replace('.',',')} km</li>`).join('')}</ol>`:''}
 ${rad.includes('canal E')?'<p>Canal E, 161,300 MHz, CTCSS 123,0 Hz : appeler sans choisir de relais.</p>':''}
 <p class="small">Urgences : 112 partout, 144 en Valais, 1414 Rega en Suisse.</p></div>`};
const secGlobal=r=>{const ds=r.days.filter(d=>d.sec);if(!ds.length)return'';const w=ds.reduce((a,d)=>ORD.indexOf(d.sec.code)>ORD.indexOf(a)?d.sec.code:a,'tel'),[c,l]=SV[w];
 const g=ds.some(d=>(d.sec.radio||'').includes('GRA')),e=ds.some(d=>(d.sec.radio||'').includes('canal E')),by=k=>ds.filter(d=>d.sec.code===k).map(d=>d.n).join(', ');
 const need=w==='balise'?'Une balise satellite (Garmin inReach) par groupe, en plus du téléphone.':w==='radio'?'Une radio de secours par groupe.':'Le téléphone suffit, une radio reste utile en secours.';
 return`<div class="note ${w==='tel'?'':w==='balise'?'h':'w'}"><b>Matériel de secours pour la sortie : <span class="pill ${c}">${l}</span></b><p style="margin:6px 0 0">${need} ${r.split?'Deux appareils si les groupes se séparent.':''} ${g?'Programmer le GRA (relais à sélectionner jour par jour). ':''}${e?'Programmer le canal E (161,300 MHz, CTCSS 123,0 Hz). ':''}</p><p class="small" style="margin:6px 0 0">${ORD.filter(k=>by(k)).map(k=>`${SV[k][1]} : ${by(k)}`).join(' · ')}. Couverture théorique, portée radio de 20 km sans calcul de masque du relief, positions des relais canal E approchées.</p></div>`};
/* ---------- accueil ---------- */
const hero=(o,back)=>`<section class="hero"><header class="in"><div class="ht">${back||''}<h1>${o.title||o.h1}</h1><p class="sub">${o.sub}</p>${o.lede?`<p class="lede ${hum("lede")?"":"ia"}">${o.lede}${iam("lede")}</p>`:""}</div><div class="totals">${(o.totals||[]).map(([b,l])=>`<div class="tot"><b>${b}</b><span>${l}</span></div>`).join('')}</div></header>${RIDGE}</section>`;
const part=(r,id)=>(r.parts||[]).find(p=>p.id===id);
const dayCards=r=>{let last='',h='';for(const d of r.days){const p=part(r,d.part);if(p&&d.part!==last){last=d.part;h+=`</div><div class="part" style="--pc:${col(p.c)}"><h3>${p.t}</h3><span>${p.dates} · ${p.s}</span><p>${p.p}</p></div><div class="days" style="margin-top:10px">`}
 h+=`<a ${p?'class="p"':''} href="${href(r,d.id)}" style="--pc:${col(p?.c)}"><span class="dn">${d.n}</span><b>${d.t}</b><span>${d.date}${d.up!=null?`, ≈ ${nf(d.up)} m D+${d.cot?`, ${d.cot}`:''}`:''}</span></a>`}
 return`<div class="days">${h}</div>`.replace('<div class="days"></div>','')};
const links=r=>`<section><h2>Préparer la sortie</h2><div class="links">${LT.map(([k,l])=>`<a href="${href(r,k)}"><b>${l}</b><span>${LS[k]}</span></a>`).join('')}</div></section>`;
const varCards=r=>`<div class="opts">${r.vars.map(v=>`<a class="opt" data-c="${v.c}" href="${href(r,'v-'+v.k)}" style="--oc:${col(v.c)}"><span class="l">${v.k.toUpperCase()}</span><b>${v.t}</b><span class="m">${v.m}</span><p>${v.p}</p></a>`).join('')}</div>`;
const cmpTable=c=>`<div class="scroll"><table class="stack"><thead><tr>${c.h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${c.rows.map(r=>`<tr>${r.map((x,i)=>`<td${i&&i<3?' class="n"':''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const notes=n=>(n||[]).map(([c,t])=>`<div class="note ${c||''} ${hum("notes")?"":"ia"}">${iam("notes")}${t}</div>`).join('');
const home=r=>{const o=r.ov,back=multi?`<p class="bc"><a href="#" style="color:var(--on-sky2)">← Toutes les options</a></p>`:'',mf=o?mapFig(o,o.cap||'')+legend(o.legend)+`<p class="small">Tracés et positions approchés, ils ne remplacent pas une carte IGN au 1:25 000.</p>`:'';
 const top=r.vars
  ? `<section><h2>Les options</h2><div class="ovgrid">${varCards(r)}<div>${mf}</div></div></section><section><h2>Comparatif</h2>${cmpTable(r.cmp)}${notes(r.notes)}</section>${r.days.some(d=>d.sec)?`<section>${secGlobal(r)}</section>`:''}`
  : `<section class="grid2"><div>${mf}</div><div>${dayCards(r)}${secGlobal(r)}</div></section>${notes(r.notes)}`;
 return hero(r,back)+IAL()+top+(r.extra||[]).filter(x=>x.at==='home').map(x=>`<section><h2>${x.h}</h2>${x.html}</section>`).join('')+links(r)};
const SR={tel:0,tel_limite:1,radio:2,balise:3,hors_zone:4},SL={tel:'Téléphone',tel_limite:'Téléphone limité',radio:'Radio',balise:'Balise',hors_zone:'Balise'};
const worst=r=>{let w=null;(r.days||[]).forEach(d=>{if(d.sec&&(!w||SR[d.sec.code]>SR[w]))w=d.sec.code});return w};
const optFacts=r=>{const ds=(r.days||[]).filter(d=>!d.html),up=ds.every(d=>d.up!=null)?ds.reduce((a,d)=>a+(+d.up||0),0):0,w=worst(r);return`<span class="facts">${ds.length?`<span>${ds.length} j</span>`:''}${up?`<span>${up.toLocaleString('fr-FR')} m D+</span>`:''}${(r.pays||[]).length?`<span>${r.pays.join(' · ')}</span>`:''}${w?`<span><i class="pastille ${({tel:'ok',tel_limite:'warn',radio:'blue',balise:'hot',hors_zone:'hot'})[w]}"></i>${SL[w]}</span>`:''}</span>`};
const ovFig=m=>`<div>${mapFig(m,m.cap)}${legend(m.legend)}<p class="small">${m.note||'Tracés approchés. Ils ne remplacent pas une carte au 1:25 000.'}</p></div>`;
const optCard=r=>`<a class="opt" data-c="${r.c}" href="${href(r,'home')}" style="--oc:${col(r.c)}"><span class="l">${r.k}</span><b>${r.t}</b>${optFacts(r)}<span class="m">${r.m}</span>${r.p?`<p class="${hum("p")?"":"ia"}">${r.p}${iam("p")}</p>`:""}</a>`;
const homeMulti=()=>{const OV=D.ovs||(D.ov?[D.ov]:[]),seen=new Set();let rows='';
 if(OV.length>1&&OV.every(m=>m.ids)){for(const m of OV){const rs=R.filter(r=>m.ids.includes(r.id));rs.forEach(r=>seen.add(r.id));rows+=`<div class="ovgrid"><div class="opts">${rs.map(optCard).join('')}</div>${ovFig(m)}</div>`}
  const rest=R.filter(r=>!seen.has(r.id));if(rest.length)rows+=`<div class="opts">${rest.map(optCard).join('')}</div>`}
 else rows=`<div class="${OV.length?'ovgrid':''}"><div class="opts">${R.map(optCard).join('')}</div>${OV.length?`<div class="ovs">${OV.map(ovFig).join('')}</div>`:''}</div>`;
 return hero(D)+IAL()+(window.ChoixFinal?window.ChoixFinal(D,href):'')+(D.intro||'')+`<section><h2>Les options</h2><div class="ovrows">${rows}</div></section>`+(D.cmp&&!((window.CHOIX||D.choix||{}).opts&&window.ChoixFinal)?`<section><h2>Comparatif</h2>${cmpTable(D.cmp)}</section>`:'')+notes(D.notes)}
/* ---------- jour ---------- */
const hebCard=(r,d)=>{const h=(r.heb||{})[d.night];if(!h)return d.nightTxt?`<div class="card"><h3>Hébergement du soir</h3><p style="margin:0">${d.nightTxt}</p></div>`:'';
 return`<div class="card"><h3>Hébergement du soir ${og('src')}${h.flag?` <span class="pill ${h.fc||'warn'}">${h.flag}</span>`:''}</h3><p style="margin:0">${h.t?`<span class="chip ${h.t==='g'?'c-g':'c-a'}">${h.t==='g'?'gardé':'autonomie'}</span> `:''}<b>${h.n}</b>. ${h.i}${h.price?` ${h.t==='g'?'DP':'Nuit'} ${h.est?'≈ ':''}${h.cur==='CHF'?'CHF ':''}${h.price}${h.cur==='CHF'?'':' €'}.`:''}${h.tel?`<br>${h.tel.join(' · ')}`:''}${h.mail?`<br>${h.mail}`:''}${(h.web||[]).map(w=>`<br>${A(w[1],w[0])}`).join('')}</p></div>`};
const bulL=(r,d)=>(d.bera||[]).map(i=>A(r.bul[i][1],r.bul[i][0])).join(' · ');
const opensAt=d=>d.iso?new Date(new Date(d.iso+'T00:00:00').getTime()-48*3600e3):null;
const anaOpen=d=>{const o=opensAt(d);return !o||Date.now()>=o.getTime()};
const fdt=t=>t.toLocaleDateString('fr-FR',{weekday:'short',day:'2-digit',month:'2-digit'});
const ANA=[['aval','Analyse avalanche'],['met','Météo du jour'],['obs','Conditions récentes']];
const anaTxt=(d,k)=>{const a=(d.ana||{})[k];return !anaOpen(d)?`<span class="small">Le ${fdt(opensAt(d))}, 48 h avant</span>`:a||'<span class="small">À venir</span>'};
const anaCards=d=>d.iso?ANA.map(([k,l])=>`<div class="card ana"><h3>${l} ${(d.ana||{})[k]&&anaOpen(d)?iam("ana"):""}</h3><div>${anaTxt(d,k)}</div></div>`).join(''):'';
const pteCard=d=>d.pte?`<div class="card"><h3>Terrain : pentes sur la trace ${og('cal')}</h3>${d.pte}</div>`:'';
const dayPage=(r,i)=>{const d=r.days[i],p=part(r,d.part),L=r.days.map(x=>[x.id,x.n+' '+x.t]);
 if(d.html)return`<section style="display:grid;gap:18px;--pc:${col(p?.c)}"><div class="pghead"><p class="kicker">${d.date}${p?' · '+p.t:''}</p><h1 style="margin:0">${d.n} : ${d.t}</h1>${d.via?`<p class="lede">${d.via}</p>`:''}</div>${d.map?mapFig({...d.map,tracks:d.tracks,pins:d.pins},d.t):''}${d.html}${pn(r,L,i)}</section>`;
 const figs=[d.up!=null&&[`≈ ${nf(Math.round(d.up/50)*50)} m`,'D+'],d.dn!=null&&[`≈ ${nf(Math.round(d.dn/50)*50)} m`,'D−'],d.km!=null&&[`≈ ${kmS(d.km)} km`,'distance'],d.max!=null&&[`${nf(d.max)} m`,'point haut'],d.cot&&[d.cot,'cotation'],...(d.figs||[])].filter(Boolean);
 return`<section style="display:grid;gap:18px;--pc:${col(p?.c)}"><div class="pghead">${multi?`<p class="bc"><a href="${href(r,'home')}">${r.tab||r.t}</a></p>`:''}<p class="kicker">${d.date}${d.part&&p?' · '+p.t:''}</p><h1 style="margin:0">${d.n} : ${d.t}</h1>${d.via?`<p class="lede">${d.via}</p>`:''}</div>
 ${d.key?`<div class="key"><b>Passage clé ${iam("key")}</b>${d.key}</div>`:''}
 <div class="figs">${figs.map(([b,l])=>`<div class="tot"><b>${b}</b><span>${l}</span></div>`).join('')}</div>
 <div class="grid2"><div>${d.map?mapFig({...d.map,zoom:d.map.w>=1000,tracks:d.tracks,pins:d.pins},d.t):''}${d.map?`<p class="small" style="margin:6px 0 0">${/swisstopo|OpenTopo/i.test(d.mapNote||'')?'':'Plan IGN v2 et pentes : jaune 30–35°, orange 35–40°, rouge 40–45°, violet au-delà. '}${d.mapNote||''} Tracés approchés, ils ne remplacent pas une carte IGN au 1:25 000.</p>`:''}
 ${d.prof?`<h3>Profil${d.prof[0].length>2?' et pentes':''} ${og('cal')}</h3><div class="prof${d.prof[0].length>2?' det':''}" data-prof='${JSON.stringify(d.prof)}' data-pas='${JSON.stringify((d.ter&&(d.ter.bands||d.ter.pas))||[])}'></div><p class="small" style="margin:4px 0 0">${d.prof[0].length>2?'Couleur selon la pente du terrain sous la trace : jaune 30–35°, orange 35–40°, rouge 40–45°, violet au-delà. Zones numérotées : passages délicats. ':'Altitudes IGN le long de la trace. '}Les D+ sont approchés.</p>`:''}${pasCard(d)}</div>
 <div class="side">${d.desc?`<div class="card desc"><h3>Description ${og('src')}</h3>${d.desc}</div>`:''}${(d.diff||[]).length?`<div class="card"><h3>Difficultés ${iam("diff")}</h3><ul>${d.diff.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}${hebCard(r,d)}${d.ter?'':pteCard(d)}
 ${(d.mb||[]).length?`<div class="card"><h3>Météo aux passages clés ${og('src')}</h3><ul>${d.mb.map(m=>`<li>${A(MBU(m),`${m[0]}, ${m[3]} m`)}</li>`).join('')}</ul></div>`:''}
 ${bulL(r,d)||d.aval?`<div class="card"><h3>Avalanches ${og('src')}</h3><p style="margin:0">${bulL(r,d)}${d.aval?`<br>${ia('aval',d.aval+iam('aval'),'span')}`:''}</p></div>`:''}${anaCards(d)}
 ${d.sec?secBlock(d.sec):''}${d.rep?`<div class="card"><h3>Repli ${iam("rep")}</h3><p style="margin:0">${d.rep}</p></div>`:''}
 ${d.logi?`<div class="card"><h3>Logistique du jour ${iam("logi")}</h3>${Array.isArray(d.logi)?`<ul>${d.logi.map(x=>`<li>${x}</li>`).join('')}</ul>`:`<p style="margin:0">${d.logi}</p>`}</div>`:''}
 ${(d.topo||[]).length?`<div class="card"><h3>Topo ${og('src')}</h3><ul>${d.topo.map(t=>`<li>${A(t[0],t[1])}</li>`).join('')}</ul></div>`:''}${d.origin?`<div class="card"><h3>Origine de la trace ${og('src')}</h3>${d.origin}</div>`:''}</div></div>${pn(r,L,i)}</section>`};
const pn=(r,L,i)=>`<nav class="pn">${i>0?`<a href="${href(r,L[i-1][0])}">← ${L[i-1][1]}</a>`:'<span></span>'}${i<L.length-1?`<a href="${href(r,L[i+1][0])}">${L[i+1][1]} →</a>`:'<span></span>'}</nav>`;
const varPage=(r,vi)=>{const v=r.vars[vi],L=r.vars.map(x=>['v-'+x.k,'Option '+x.k.toUpperCase()]);
 return`<section style="display:grid;gap:18px"><div class="pghead"><h1 style="color:${col(v.c)};margin:0">Option ${v.k.toUpperCase()} : ${v.t}</h1><p class="kicker">${v.m}</p><p class="lede">${v.p}</p></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Jour</th><th>Étape</th><th>Itinéraire</th><th>D+ (m)</th><th>Ski</th><th>Nuit</th></tr></thead><tbody>${v.days.map(x=>`<tr><td><b>${x[0]}</b>${x[6]?`<br><a class="dlink" href="${href(r,x[6])}">page ${x[6].toUpperCase()}</a>`:''}</td><td>${x[1]}</td><td>${x[2]}</td><td class="n">${x[3]}</td><td>${x[4]}</td><td>${x[5]}</td></tr>`).join('')}</tbody></table></div>
 ${v.maps?`<div class="maps">${v.maps.map(([id,ix])=>{const d=r.days.find(x=>x.id===id);return d?mapFig({...d.map,tracks:ix?ix.map(i=>d.tracks[i]):d.tracks,pins:d.pins},d.t):''}).join('')}</div>`:''}${v.note?`<p class="note">${v.note}</p>`:''}${pn(r,L,vi)}</section>`};
/* ---------- logistique ---------- */
const lg=(r,k)=>r.lg?.[k]||{};
const nights=r=>r.days.filter(d=>d.night&&r.heb[d.night]);
const tabHeb=r=>`<div class="scroll"><table class="stack"><thead><tr><th>Nuit</th><th>Hébergement ${og('src')}</th><th>Contact</th><th>À faire</th></tr></thead><tbody>${nights(r).map(d=>{const h=r.heb[d.night];return`<tr class="${h.t==='a'?'auto':''}"><td>${d.n}<br>${d.date}</td><td>${h.t?`<span class="chip ${h.t==='g'?'c-g':'c-a'}">${h.t==='g'?'gardé':'autonomie'}</span> `:''}<b>${h.n}</b>${h.flag?`<span class="flag">${h.flag}</span>`:''}<br><span class="small">${h.i}</span></td><td>${(h.tel||[]).map(t=>`<span class="tel">${t}</span>`).join('<br>')}${h.mail?`<br>${h.mail}`:''}${(h.web||[]).map(w=>`<br>${A(w[1],w[0])}`).join('')}</td><td>${h.todo||''}</td></tr>`}).join('')}${(r.hebExtra||[]).map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td><td>${x[2]}</td><td>${x[3]}</td></tr>`).join('')}</tbody></table></div>${lg(r,'heb').n?`<p class="note">${lg(r,'heb').n}</p>`:''}`;
const tabTrans=r=>{const t=r.tr;return(t.map?mapFig(t.map,'Accès'):'')+`<div class="grid2">${(t.scen||[]).map(s=>`<div class="card"><span class="pill ${s[0]}">${s[1]}</span><h3>${s[2]}</h3><p style="margin:0">${s[3]}</p>${s[4]?`<p class="small" style="margin:6px 0 0">${s[4]}</p>`:''}</div>`).join('')}</div>`
 +(t.roads?`<div class="card"><h3>Temps de route ${og('cal')}</h3><table class="rt">${t.roads.map(x=>`<tr><td><b>${x[0]}</b><br><span class="small">${x[1]}</span></td><td class="n">${x[2]} km</td><td class="n">≈ ${Math.floor(x[3]/60)} h ${String(x[3]%60).padStart(2,'0')}</td></tr>`).join('')}</table><p class="small">Calcul OSRM sans trafic ni neige.</p></div>`:'')
 +((t.att||[]).length?`<div class="note"><b>Points d'attention ${iam("att")}</b><ul style="margin:4px 0 0">${t.att.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:'')};
const tabMeteo=r=>`${r.days.some(d=>d.iso)?`<section><h2>Analyse jour par jour</h2><p class="small">Publiée 48 h avant chaque jour, à partir des bulletins et des modèles du moment.</p><div class="scroll"><table class="stack"><thead><tr><th>Jour</th>${ANA.map(a=>`<th>${a[1]}</th>`).join('')}</tr></thead><tbody>${r.days.filter(d=>d.iso&&!d.html).map(d=>`<tr><td>${d.n}</td>${ANA.map(([k])=>`<td>${anaTxt(d,k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`:''}<section><h2>Meteoblue aux passages clés ${og('src')}</h2><div class="scroll"><table class="stack"><thead><tr><th>Jour</th><th>Passage</th><th>Lien</th></tr></thead><tbody>${r.days.filter(d=>!d.html).flatMap(d=>(d.mb||[]).map(m=>`<tr><td>${d.n}</td><td>${m[0]}, ${m[3]} m</td><td>${A(MBU(m),'Meteoblue')}</td></tr>`)).join('')}</tbody></table></div></section>
 <section><h2>Avalanches ${og('src')}</h2>${lg(r,'meteo').l?`<p>${lg(r,'meteo').l}</p>`:''}<div class="scroll"><table class="stack"><thead><tr><th>Jour</th><th>Bulletins</th><th>Pente à surveiller ${iam("aval")}</th><th>Créneau</th></tr></thead><tbody>${r.days.filter(d=>!d.html).map(d=>`<tr><td>${d.n}</td><td>${bulL(r,d)}</td><td>${ia('aval',d.aval,'span')}</td><td>${anaOpen(d)?d.crn||'':''}</td></tr>`).join('')}</tbody></table></div>${lg(r,'meteo').n?`<p class="note">${lg(r,'meteo').n}</p>`:''}</section>`;
const grp=()=>{const g=D.groups||[];return g.length?lsg(D.id+'-g',g[0].k):''};
const matKey=(g)=>`${D.id}-mat-${g}`;
const matList=(g,r)=>D.mat.map((c,ci)=>[c[0],c[1].map((it,ii)=>({it,id:ci+'-'+ii})).filter(x=>(!g||!x.it[3]||x.it[3].includes(g))&&(x.it[2]!=='g'||r.glacier))]).filter(c=>c[1].length);
const tabMat=r=>{const g=grp(),st=lsg(matKey(g),{}),L=matList(g,r);
 const gl=D.groups?`<div class="tgl">${D.groups.map(x=>`<button data-g="${x.k}" class="${x.k===g?'on':''}">${x.l}</button>`).join('')}</div>`:'';
 return secGlobal(r)+`<div class="grid2"><div class="card"><h2>Matériel individuel</h2>${gl}<div class="chk">${L.map(([c,its])=>`<h3>${c}</h3>${its.map(({it,id})=>`<label><input type="checkbox" data-id="${id}" ${st[id]?'checked':''}><span>${it[0]}${it[1]?` <span class="small">${it[1]}</span>`:''}${it[2]==='k'?' <span class="flag">clé</span>':''}</span></label>`).join('')}`).join('')}</div>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button id="copy">Copier pour WhatsApp</button><button class="s" id="reset">Tout décocher</button></div><p id="copied" class="small" hidden></p></div>
 <div><div class="card"><h2>Matériel collectif</h2><div class="scroll"><table class="stack"><thead><tr><th>Quoi</th><th>Qté</th><th>Qui</th><th>Pourquoi</th></tr></thead><tbody>${D.coll.filter(c=>c[4]!=='g'||r.glacier).map(c=>`<tr><td><b>${c[0]}</b>${c[4]==='k'?' <span class="flag">clé</span>':''}</td><td class="n">${c[1]}</td><td class="who">${c[2]}</td><td>${c[3]==='CARTES'?(r.maps||''):c[3]}</td></tr>`).join('')}</tbody></table></div></div>
 ${r.food?`<div class="card" style="margin-top:14px"><h2>Repas</h2><div class="scroll"><table class="stack"><thead><tr><th>Jour</th><th>Petit-déj</th><th>Midi</th><th>Soir</th></tr></thead><tbody>${r.days.filter(d=>r.food[d.id]).map(d=>{const f=r.food[d.id];return`<tr><td>${d.n}</td><td>${f[0]||'—'}</td><td>${f[1]}</td><td>${f[2]}</td></tr>`}).join('')}</tbody></table></div></div>`:''}</div></div>`};
const price=(h)=>h.cur==='CHF'?h.price*(D.chf||1.07):h.price;
const tabBud=r=>{const b=r.bud,s=lsg(D.id+'-'+r.id+'-b2',{});const v=(k,d)=>s[k]??b[k]??d,tx=b.tx||{lbl:'Transferts (€)',v:0};
 const rows=nights(r).filter(d=>r.heb[d.night].price);
 return`<div class="grid2"><div class="card"><h2>Calculateur ${og('cal')}</h2><div class="row"><label>Participants<input id="bnp" type="number" min="0" value="${v('np',6)}"></label><label>Co-encadrants<input id="bnc" type="number" min="0" value="${v('nc',0)}"></label><label>Encadrant cadre<input id="bnk" type="number" min="0" value="${v('nk',1)}"></label>
 <label>Km minibus<input id="bkm" type="number" min="0" value="${s.km??b.km}"></label><label>${tx.lbl}<input id="btx" type="number" min="0" step="5" value="${s.tx??tx.v}"></label>${(typeof b.toll==='object'||(b.scen||[]).some(x=>x[3]))?`<div><span class="small">Classe du minibus</span><div class="seg" id="bcl">${[1,2].map(c=>`<button data-c="${c}" class="${(s.cl||2)==c?'on':''}">Classe ${c}</button>`).join('')}</div></div>`:''}</div>
 ${(b.scen||[]).length?`<label class="row" style="display:flex">Scénario<select id="bsc" style="min-height:44px">${b.scen.map((x,i)=>`<option value="${i}">${x[0]}</option>`).join('')}</select></label>`:''}
 <p class="small">Minibus à 0,45 €/km, péages, tunnel, transferts. Refuges compris. Les participants prennent en charge l'encadrant (transport et refuges), un co-encadrant paie une demi-part. ${b.note||''} Vivres et gaz non comptés.</p></div>
 <div class="card"><p style="margin:0;color:var(--muted)">Total par participant, transport et refuges</p><div class="big" id="bout">—</div><p id="bdet" style="font-size:14.5px"></p></div></div>
 ${rows.length?`<h2 style="margin-top:18px">Refuges, prix par personne (compris dans le total) ${og('src')}</h2><div class="scroll"><table class="stack"><thead><tr><th>Nuit</th><th>Lieu</th><th>Par personne</th></tr></thead><tbody>${rows.map(d=>{const h=r.heb[d.night];return`<tr><td>${d.n}</td><td>${h.n}</td><td class="n">${h.est?'≈ ':''}${Math.round(price(h))} €${h.cur==='CHF'?` <span class="small">(CHF ${h.price})</span>`:''}</td></tr>`}).join('')}<tr class="grp"><td colspan="2">Total</td><td class="n">≈ ${Math.round(rows.reduce((a,d)=>a+price(r.heb[d.night]),0))} €</td></tr></tbody></table></div>`:''}`};
const logiPage=(r,k)=>{const f={heb:tabHeb,trans:tabTrans,meteo:tabMeteo,mat:tabMat,bud:tabBud}[k],l=LT.find(x=>x[0]===k)[1],o=lg(r,k);
 return`<section style="display:grid;gap:14px">${multi?`<p class="bc"><a href="${href(r,'home')}">${r.tab||r.t}</a></p>`:''}<h1 style="margin:0">${l}</h1>${o.l&&k!=='meteo'?`<p class="lede ${hum('lg')?'':'ia'}">${o.l}${iam('lg')}</p>`:''}${f(r)}${(r.extra||[]).filter(x=>x.at===k).map(x=>`<section><h2>${x.h}</h2>${x.html}</section>`).join('')}</section>`};
/* ---------- route ---------- */
const tabsRow=(L,cur,r)=>`<div class="tabs">${L.map(([id,l])=>`<a href="${href(r,id)}" class="${id===cur?'on':''}">${l}</a>`).join('')}</div>`;
const route=()=>{const{r,pg}=parse();let h='',nav='';
 if(!r){h=homeMulti();nav=''}else{
  const isDay=r.days.some(d=>d.id===pg),isV=pg.startsWith('v-'),isL=LT.some(x=>x[0]===pg);
  const sec=pg==='home'?'home':isDay?'days':isV?'vars':'logi';
  const S=[['home','Accueil',pg==='home'],['days','Jours',r.days[0]&&r.days[0].id],...(r.vars?[['vars','Options','v-'+r.vars[0].k]]:[]),['logi','Logistique','heb']];
  nav=(multi?`<a href="#" class="">Toutes les options</a>${R.map(x=>`<a href="${href(x,'home')}" class="${x===r?'on':''}">${x.tab||x.t}</a>`).join('')}<span class="sp"></span>`:'')+S.map(([k,l,t])=>`<a href="${k==='home'?href(r,'home'):href(r,t)}" class="${sec===k?'on':''}">${l}</a>`).join('');
  const sub=sec==='days'?tabsRow(r.days.map(d=>[d.id,d.n]),pg,r):sec==='vars'?tabsRow(r.vars.map(v=>['v-'+v.k,'Option '+v.k.toUpperCase()]),pg,r):sec==='logi'?tabsRow(LT,pg,r):'';
  const i=r.days.findIndex(d=>d.id===pg);
  h=(pg==='home'?home(r):isDay?dayPage(r,i):isV?varPage(r,r.vars.findIndex(v=>'v-'+v.k===pg)):isL?logiPage(r,pg):home(r));
  if(pg!=='home')h=sub+h}
 $('#foot').innerHTML=(D.src||'')+(r&&r.src?`<p>${r.src}</p>`:'');$('#nav').innerHTML=nav;main.innerHTML=h+(r&&pg!=='home'?IAL():'');document.title=D.title+(r?' · '+(r.tab||r.t):'');
 main.querySelectorAll('[data-prof]').forEach(drawProf);window.scrollTo(0,0)};
addEventListener('hashchange',route);
/* survol d'une option : met en avant ses tracés sur la carte de la section */
const hl=(o,on)=>{const sec=o.closest('section');if(!sec)return;sec.querySelectorAll('.mapb svg').forEach(sv=>{const gs=[...sv.querySelectorAll('.trk')];if(!gs.some(g=>g.dataset.c===o.dataset.c))return;sv.classList.toggle('hl',on);gs.forEach(g=>{const m=on&&g.dataset.c===o.dataset.c;g.classList.toggle('on',m);if(m)sv.appendChild(g);g.querySelectorAll('polyline').forEach(p=>{p.dataset.w=p.dataset.w||p.getAttribute('stroke-width');p.setAttribute('stroke-width',m?p.dataset.w*1.7:p.dataset.w)})})})};
['mouseover','focusin'].forEach(ev=>main.addEventListener(ev,e=>{const o=e.target.closest('.opt[data-c]');if(o&&!o.contains(e.relatedTarget))hl(o,true)}));
['mouseout','focusout'].forEach(ev=>main.addEventListener(ev,e=>{const o=e.target.closest('.opt[data-c]');if(o&&!o.contains(e.relatedTarget))hl(o,false)}));
new ResizeObserver(()=>main.querySelectorAll('[data-prof]').forEach(drawProf)).observe(main);
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(main,{childList:true,subtree:true});
/* ---------- interactions (délégation) ---------- */
const cur=()=>parse().r;
const bud=()=>{const r=cur(),b=r.bud,g=id=>+$('#'+id).value||0,cl=+($('#bcl .on')?.dataset.c||1),sc=(b.scen||[])[+($('#bsc')?.value||0)],T=sc&&sc[3]?sc[3]:b.toll,toll=typeof T==='object'?T[cl]:(T||0);
 const x=b.tx||{},km=g('bkm'),tx=g('btx')*(x.chf?(D.chf||1.07):1)*(x.pp?g('bnp')+g('bnc')+g('bnk'):1),tot=km*.45+toll+(b.tunnel||0)+tx,parts=g('bnp')+g('bnc')/2,R=nights(r).reduce((t,d)=>t+(r.heb[d.night].price?price(r.heb[d.night]):0),0),enc=R*(g('bnk')+g('bnc')/2),all=parts?(tot+R*(g('bnp')+g('bnc')+g('bnk')))/parts:0;
 lss(D.id+'-'+r.id+'-b2',{np:g('bnp'),nc:g('bnc'),nk:g('bnk'),km,tx:g('btx'),cl});
 $('#bout').textContent=parts?Math.round(all)+' €':'—';$('#bdet').innerHTML=!parts?'':`Ses refuges ${Math.round(R)} €, sa part du transport ${Math.round(tot/parts)} €, sa part des refuges de l'encadrant ${Math.round(all-R-tot/parts)} €.<br>Transport : ${Math.round(tot)} € au total (minibus ${Math.round(km*.45)} €, péages ${toll+(b.tunnel||0)} €, transferts ${Math.round(tx)} €), pour ${parts} parts.${g('bnc')?` Co-encadrant : ${Math.round(all/2)} €.`:''} Encadrant : 0 €.${b.tollNote?`<br><span class="small">${b.tollNote}</span>`:''}`};
main.addEventListener('input',e=>{if(e.target.closest('.row'))bud()});
main.addEventListener('change',e=>{const c=e.target;if(c.id==='iaoff'){lss('dossier-ia-off',c.checked);iaSet(c.checked);return}if(c.matches('.chk input')){const g=grp(),s=lsg(matKey(g),{});s[c.dataset.id]=c.checked;lss(matKey(g),s)}
 if(c.id==='bsc'){const x=cur().bud.scen[c.value];$('#bkm').value=x[1];if(x[2]!=null)$('#btx').value=x[2];bud()}});
main.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.z){const f=t.closest('.mapf'),z=t.dataset.z,sc=f.querySelector('.dscroll');f.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b===t));f.querySelector('.mapb').style.width=z==='fit'?'':(+f.dataset.w*z)+'px';sc.classList.toggle('zoomed',z!=='fit')}
 else if(t.dataset.g){lss(D.id+'-g',t.dataset.g);route()}
 else if(t.id==='reset'){lss(matKey(grp()),{});route()}
 else if(t.id==='copy'){const g=grp(),txt=`${D.title}, matériel${g?' ('+D.groups.find(x=>x.k===g).l+')':''} :\n`+matList(g,cur()).map(([c,its])=>`\n*${c}*\n`+its.map(({it})=>'- '+it[0]).join('\n')).join('');const m=$('#copied');m.hidden=false;try{await navigator.clipboard.writeText(txt);m.textContent='Liste copiée.'}catch(x){m.textContent='Copie refusée par le navigateur.'}}
 else if(t.dataset.c){main.querySelectorAll('#bcl button').forEach(b=>b.classList.toggle('on',b===t));bud()}});
addEventListener('hashchange',()=>{if($('#bnp'))bud()});
route();if($('#bnp'))bud();
})();
