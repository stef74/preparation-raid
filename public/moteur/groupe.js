/* Participants et coûts. Données : window.GROUPE (participants.js). Aucun texte d'IA. Ne pas modifier par dossier.
   Effectif de départ : les confirmés de la liste, sinon bud.np, nc et nk du premier raid. Le lecteur peut le changer, sur son appareil seulement. */
(()=>{
const KM=.45,PLACES=9;
const ST={ok:['confirmé','confirmés'],att:['en attente','en attente'],la:["sur liste d'attente","sur liste d'attente"],non:['refusé ou annulé','refusés ou annulés']};
const RO={k:['encadrant','encadrants'],c:['co-encadrant','co-encadrants'],p:['participant','participants']};
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const nb=(n,[a,b])=>`${n} ${n>1?b:a}`;
const liste=()=>((window.GROUPE||{}).l||[]).filter(x=>x&&ST[x.s]).map(x=>({...x,r:RO[x.r]?x.r:'p'}));
const CLE='choix-effectif',MAX=2*PLACES;
const base=D=>{const l=liste().filter(x=>x.s==='ok'),n=k=>l.filter(x=>x.r===k).length,g={np:n('p'),nc:n('c'),nk:n('k')};if(g.np+g.nc)return{...g,liste:true};
 const b=(D.raids.find(r=>r.bud&&r.bud.np)||{}).bud;return b?{np:b.np,nc:b.nc||0,nk:b.nk??1}:null};
const tot=g=>g.np+g.nc+g.nk,cles=g=>[g.np,g.nc,g.nk,g.liste?1:0].join();
/* l'effectif choisi ne vaut que pour la liste sur laquelle il a été choisi */
const choisi=g=>{try{const c=JSON.parse(localStorage.getItem(CLE));return c&&c.b===cles(g)&&c.n>=mini(g)&&c.n<=MAX?c.n:null}catch(e){return null}};
const mini=g=>g.nc+g.nk+(g.nc?0:1);
/* effectif possible (GROUPE.max) : deuxième montant entre parenthèses, tant que le lecteur n'a pas choisi d'effectif */
const autre=D=>{const g=base(D),m=+(window.GROUPE||{}).max;return g&&g.liste&&choisi(g)==null&&m>tot(g)&&m<=MAX?{np:m-g.nc-g.nk,nc:g.nc,nk:g.nk}:null};
const retenus=D=>{const g=base(D);if(!g)return null;const n=choisi(g)??tot(g);return{np:n-g.nc-g.nk,nc:g.nc,nk:g.nk}};
/* transport commun et nuits des encadrants, partagés entre les parts : une par participant, une demie par co-encadrant */
const cout=({R,km,toll=0,tunnel=0,tx=0,parPers,np,nc,nk})=>{const parts=np+nc/2,pers=np+nc+nk,transferts=tx*(parPers?pers:1),commun=km*KM+toll+tunnel+transferts;
 if(!parts)return null;const cadre=np===1&&!nc&&nk===1?.5:nk/* un encadrant pour un participant : nuits prises en charge à moitié */;
 return{parts,tot:commun,transferts,all:(commun+R*(np+nc+cadre))/parts}};
const nuits=(r,chf)=>r.days.filter(d=>d.night&&r.heb[d.night]).reduce((t,d)=>{const h=r.heb[d.night];return t+(h.price||0)*(h.cur==='CHF'?chf:1)},0);
const prix=(r,D)=>{const g=retenus(D),b=r.bud;if(!g||!b||!b.km)return r.prix||'';const chf=D.chf||1.07,x=b.tx||{},T=b.toll;
 const eur=q=>{const c=cout({R:nuits(r,chf),km:b.km,toll:T&&typeof T==='object'?T[2]:T||0,tunnel:b.tunnel||0,tx:(x.v||0)*(x.chf?chf:1),parPers:x.pp,...q});return c?`${Math.round(c.all/5)*5} €`:''},a=autre(D);return eur(g)?`≈ ${eur(g)}${a?` (${eur(a)} à ${tot(a)})`:''}`:r.prix||''};
const compte=g=>['p','c','k'].map(k=>[g['n'+k],RO[k]]).filter(x=>x[0]).map(x=>nb(...x)).join(', ');
const note=D=>{const g=retenus(D);return g?`Budget par participant${autre(D)?`, entre parenthèses à ${tot(autre(D))}`:''}.`:D.prixNote||''};
const bloc=D=>{const l=liste(),b=base(D);if(!l.length&&!b)return'';const G=window.GROUPE||{},g=retenus(D),n=s=>l.filter(x=>x.s===s).length,noms=l.filter(x=>x.n),d=new Date(G.le),t=g?tot(g):0;
 const pas=(v,s,a,off)=>`<button type="button" data-gre="${v}" aria-label="${a}"${off?' disabled':''}>${s}</button>`;
 return`<div class="gr" data-gr><h3>${l.length?'Participants':'Effectif'}</h3>${l.length?`<p class="gr-c">${Object.keys(ST).filter(n).map(s=>`<span class="pill ${{ok:'ok',att:'warn',la:'warn',non:'hot'}[s]}">${nb(n(s),ST[s])}</span>`).join(' ')}</p>`:''}${g?`<div class="gr-e"><span class="small">Coûts calculés à</span><div class="gr-n" role="group" aria-label="Effectif, encadrants compris">${pas(t-1,'−','Une personne de moins',t<=mini(b))}<output aria-live="polite"><b>${t}</b> personnes</output>${pas(t+1,'+','Une personne de plus',t>=MAX)}</div>${t!==tot(b)?`<button type="button" class="s" data-gre="0">Revenir à ${tot(b)}${b.liste?` (confirmés)`:''}</button>`:''}</div>`:''}<p class="small">${g?note(D):'Coûts non calculés.'}${t>PLACES?` À ${t}, un minibus ne suffit pas : transport à revoir.`:''}${l.length&&!isNaN(d)?` Liste du ${d.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',timeZone:'Europe/Paris'})}${/^https:\/\//.test(G.src||'')?`, <a href="${esc(G.src)}" target="_blank" rel="noopener">fiche de la collective</a>`:''}.`:''}</p>${noms.length?`<details><summary>Voir la liste</summary><ul>${noms.map(x=>`<li>${esc(x.n)}<span class="small">${RO[x.r][0]}, ${ST[x.s][0]}</span></li>`).join('')}</ul></details>`:''}</div>`};
window.Groupe={retenus,compte,cout,prix,note,bloc};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gre]');if(!b)return;const n=+b.dataset.gre,g=base(window.DOS||{raids:[]});if(!g)return;
 try{n?localStorage.setItem(CLE,JSON.stringify({n,b:cles(g)})):localStorage.removeItem(CLE)}catch(x){}
 document.dispatchEvent(new CustomEvent('groupe',{detail:b.textContent==='−'?0:1}))});
})();
