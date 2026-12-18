/* =====================================================================
   RéviZen+ : comptes en ligne (Supabase), manuels, séances, suggestions,
   années scolaires. Chargé APRÈS le script principal de index.html,
   dont il réutilise l'état global `S` et les helpers (modal, toast, save…).
   ===================================================================== */

/* ============================== UTILS ============================== */
const RZ_KEY_LEGACY='revizen_data_v1';
function lISO(d){d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function addDaysISO(iso,n){const d=parseD(iso);d.setDate(d.getDate()+n);return lISO(d)}
function diffDays(a,b){return Math.round((parseD(b)-parseD(a))/864e5)}
function weekStartISO(iso){const d=parseD(iso);d.setDate(d.getDate()-((d.getDay()+6)%7));return lISO(d)}
function deepEq(a,b){
  if(a===b)return true;
  if(a==null||b==null||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)!==Array.isArray(b))return false;
  const ka=Object.keys(a),kb=Object.keys(b);
  if(ka.length!==kb.length)return false;
  return ka.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&deepEq(a[k],b[k]));
}
function jclone(o){return JSON.parse(JSON.stringify(o))}
function agoLabel(iso){if(!iso)return 'jamais révisé';const n=diffDays(iso,lISO());return n<=0?'aujourd\u2019hui':n===1?'hier':'il y a '+n+' j'}

/* ============================== NIVEAUX / ANNÉES ============================== */
const LEVELS=[
  {id:'6e',label:'6ème',mode:'college'},{id:'5e',label:'5ème',mode:'college'},{id:'4e',label:'4ème',mode:'college'},
  {id:'3e',label:'3ème',mode:'brevet'},{id:'2nde',label:'Seconde',mode:'bac'},{id:'1re',label:'Première',mode:'premiere'},
  {id:'term',label:'Terminale',mode:'terminale'},{id:'sup',label:'Études supérieures',mode:'sup'}];
function levelById(id){return LEVELS.find(l=>l.id===id)}
function levelLbl(id){const l=levelById(id);return l?l.label:'—'}
function levelForMode(m){return (LEVELS.find(l=>l.mode===m)||LEVELS[3]).id}
function nextLevelId(id){const i=LEVELS.findIndex(l=>l.id===id);return LEVELS[Math.min(LEVELS.length-1,i+1)].id}
function schoolYearLabel(d){d=d||new Date();const y=d.getMonth()>=7?d.getFullYear():d.getFullYear()-1;return y+'-'+(y+1)}
function curYear(){return S.years.find(y=>y.id===S.yearId)||S.years[S.years.length-1]}

/* Complète un état (ancien ou vide) avec les nouveaux champs, sans rien supprimer. */
function rzNormalize(){
  if(!S||typeof S!=='object')return;
  if(!S.profile)S.profile={name:'',examMode:'brevet',examDate:'2027-07-01'};
  ['manuals','msessions','mgoals','years','archivedChapters','homework','exams','revisions','sessions','chapters','subjects'].forEach(k=>{if(!Array.isArray(S[k]))S[k]=[]});
  if(!S.availability||!Array.isArray(S.availability.days)||S.availability.days.length!==7)S.availability={days:[45,45,90,45,45,120,90]};
  if(!Array.isArray(S.wantedSubjects))S.wantedSubjects=[];
  if(!S.sugDismissed||typeof S.sugDismissed!=='object')S.sugDismissed={};
  if(!S.profile.level||!levelById(S.profile.level))S.profile.level=levelForMode(S.profile.examMode);
  if(!S.years.length){
    const id=uid();S.years.push({id,label:schoolYearLabel(),level:S.profile.level,startedAt:lISO(),archived:false});S.yearId=id;
  }
  if(!S.years.some(y=>y.id===S.yearId))S.yearId=S.years.filter(y=>!y.archived).slice(-1)[0]?.id||S.years[S.years.length-1].id;
}
function chapById(id){return S.chapters.find(c=>c.id===id)||S.archivedChapters.find(c=>c.id===id)}

/* ============================== MANUELS : DONNÉES ============================== */
function manualById(id){return S.manuals.find(m=>m.id===id)}
function sessMin(s){return s.minutes!=null?s.minutes:(s.dur||0)}
function doneSess(filter){return S.msessions.filter(s=>s.done&&(!filter||filter(s)))}
function manualStats(mid){
  const ds=doneSess(s=>s.manualId===mid);
  const last=ds.map(s=>s.doneAt||s.date).sort().slice(-1)[0]||null;
  return {min:ds.reduce((a,s)=>a+sessMin(s),0),count:ds.length,last};
}
function yearSessions(yid){return S.msessions.filter(s=>s.yearId===yid)}
function periodRange(period){
  const t=lISO();
  if(period==='week'){const a=weekStartISO(t);return [a,addDaysISO(a,6)]}
  if(period==='month'){const d=parseD(t);return [lISO(new Date(d.getFullYear(),d.getMonth(),1)),lISO(new Date(d.getFullYear(),d.getMonth()+1,0))]}
  return ['0000-01-01','9999-12-31'];
}
function goalProgress(g){
  const [a,b]=periodRange(g.period);
  const ds=doneSess(s=>s.yearId===g.yearId&&(!g.manualId||s.manualId===g.manualId)&&(s.doneAt||s.date)>=a&&(s.doneAt||s.date)<=b);
  return g.kind==='sessions'?ds.length:ds.reduce((x,s)=>x+sessMin(s),0);
}
function goalLabel(g){
  const m=g.manualId?manualById(g.manualId):null;
  const per={week:'cette semaine',month:'ce mois-ci',year:'cette année scolaire'}[g.period];
  const unit=g.kind==='sessions'?'séance'+(g.target>1?'s':''):'min';
  return `${m?m.name:'Tous mes manuels'} · ${g.target} ${unit} ${per}`;
}

/* ============================== COMPTES + SYNCHRO (Supabase) ============================== */
const rz={enabled:false,sb:null,user:null,version:0,rev:0,pushing:false,timer:null,status:'off',ckey:null,recovery:false,pseudo:''};
function rzCfg(){const c=window.REVIZEN_CONFIG||{};return (c.SUPABASE_URL&&c.SUPABASE_ANON_KEY&&window.supabase&&window.supabase.createClient)?c:null}
function rzFriendly(e){
  const m=String((e&&e.message)||e||'');
  if(/Invalid login/i.test(m))return 'E-mail ou mot de passe incorrect.';
  if(/not confirmed/i.test(m))return 'Confirme d\u2019abord ton e-mail (clique sur le lien reçu), puis reconnecte-toi.';
  if(/already registered|already been registered/i.test(m))return 'Un compte existe déjà avec cet e-mail. Connecte-toi !';
  if(/rate limit|too many/i.test(m))return 'Trop de tentatives. Patiente quelques minutes puis réessaie.';
  if(/at least \d+ char/i.test(m)||/weak/i.test(m))return 'Mot de passe trop faible (8 caractères minimum).';
  if(/fetch|network|Failed/i.test(m))return 'Pas de connexion à Internet. Réessaie.';
  return 'Oups : '+m;
}
function rzSetStatus(s){
  rz.status=s;
  const el=document.getElementById('rz-sync');
  if(el)el.innerHTML=rzStatusHtml();
}
function rzStatusHtml(){
  return ({sync:'⏳ Synchronisation…',ok:'☁️ Synchronisé',offline:'⚠️ Hors ligne — modifications gardées sur cet appareil',off:'💻 Mode local'})[rz.status]||'';
}

/* ---- Persistance appelée par save() du script principal ---- */
function RZ_PERSIST(){
  if(rz.user){
    try{localStorage.setItem(rz.ckey,JSON.stringify(S));localStorage.setItem(rz.ckey+'_dirty','1');}catch(e){}
    rz.rev++;rzSchedulePush(1500);
  }else if(!rz.enabled){
    try{localStorage.setItem(RZ_KEY_LEGACY,JSON.stringify(S));}catch(e){}
  } /* comptes activés mais pas connecté : on n'écrit jamais rien */
}
function rzSchedulePush(ms){clearTimeout(rz.timer);rz.timer=setTimeout(rzPush,ms)}

/* ---- Fusion en cas de modification simultanée sur deux appareils ---- */
function rzMerge(remote,local){
  const out=Object.assign({},remote);
  for(const k of Object.keys(local)){
    const l=local[k],r=remote[k];
    if(r===undefined){out[k]=l;continue}
    if(Array.isArray(l)&&Array.isArray(r)){
      if(l.every(x=>x&&typeof x==='object'&&x.id)&&r.every(x=>x&&typeof x==='object'&&x.id)){
        const ids=new Set(l.map(x=>x.id));out[k]=l.concat(r.filter(x=>!ids.has(x.id)));  /* local gagne, on garde l'union */
      }else out[k]=Array.from(new Set(l.concat(r).map(x=>JSON.stringify(x)))).map(x=>JSON.parse(x));
    }else if(k==='studyLog'){
      const o=Object.assign({},r);for(const d in l)o[d]=Math.max(l[d]||0,r[d]||0);out[k]=o;
    }else if(k==='sugDismissed'){
      const o=Object.assign({},r);for(const d in l)o[d]=(l[d]>(o[d]||''))?l[d]:o[d];out[k]=o;
    }else if(['points','streak'].includes(k))out[k]=Math.max(l||0,r||0);
    else if(k==='lastWin')out[k]=(l||'')>(r||'')?l:r;
    else if(k==='onboarded')out[k]=!!(l||r);
    else if(k==='createdAt')out[k]=Math.min(l||Infinity,r||Infinity);
    else if(l&&typeof l==='object'&&r&&typeof r==='object'&&!Array.isArray(l))out[k]=Object.assign({},r,l);
    else out[k]=l;
  }
  return out;
}

/* ---- Envoi vers le cloud ---- */
async function rzPush(){
  if(!rz.user||rz.pushing)return;
  rz.pushing=true;rzSetStatus('sync');
  const revAtStart=rz.rev;
  try{
    let res=await rz.sb.rpc('save_user_data',{p_data:jclone(S),p_expected_version:rz.version});
    if(res.error)throw res.error;
    let r=res.data;
    if(r&&r.ok===false){  /* un autre appareil a écrit entre-temps : on fusionne puis on réessaie */
      S=Object.assign(freshState(),rzMerge(r.data||{},jclone(S)));rzNormalize();
      rz.version=r.version;
      try{localStorage.setItem(rz.ckey,JSON.stringify(S));}catch(e){}
      res=await rz.sb.rpc('save_user_data',{p_data:jclone(S),p_expected_version:rz.version});
      if(res.error)throw res.error;
      r=res.data;
      if(!r||r.ok===false)throw new Error('conflit persistant');
      rzSafeRender();
    }
    rz.version=r.version;
    if(rz.rev===revAtStart){localStorage.removeItem(rz.ckey+'_dirty');rzSetStatus('ok');}
    else{rz.pushing=false;rzSchedulePush(300);return}
  }catch(e){
    console.warn('push',e);rzSetStatus('offline');rzSchedulePush(15000);
  }
  rz.pushing=false;
}
async function rzFlush(){clearTimeout(rz.timer);let n=0;while(rz.user&&localStorage.getItem(rz.ckey+'_dirty')&&n++<3){rz.pushing=false;await rzPush();}}

/* ---- Récupération depuis le cloud (autre appareil) ---- */
async function rzFetchRemote(){
  const {data,error}=await rz.sb.from('user_data').select('data,version').eq('user_id',rz.user.id).maybeSingle();
  if(error)throw error;
  return data||null;
}
function rzBusyUI(){
  const a=document.activeElement;
  return !!document.getElementById('modal-root').innerHTML.trim()||(typeof focus!=='undefined'&&focus.running&&focus.t)||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
function rzSafeRender(){if(!rzBusyUI())render();else{rz.needRender=true}}
async function rzPull(){
  if(!rz.user||rz.pushing||localStorage.getItem(rz.ckey+'_dirty')||rzBusyUI())return;
  try{
    const r=await rzFetchRemote();
    if(r&&r.version>rz.version){
      S=Object.assign(freshState(),r.data);rzNormalize();rz.version=r.version;
      try{localStorage.setItem(rz.ckey,JSON.stringify(S));}catch(e){}
      render();toast('Données mises à jour depuis ton autre appareil ☁️');
    }
    rzSetStatus('ok');
  }catch(e){rzSetStatus('offline')}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){rzPull();if(rz.user&&localStorage.getItem(rz.ckey+'_dirty'))rzSchedulePush(200)}});
window.addEventListener('online',()=>{if(rz.user&&localStorage.getItem(rz.ckey+'_dirty'))rzSchedulePush(200);rzPull()});
window.addEventListener('beforeunload',()=>{if(rz.user&&localStorage.getItem(rz.ckey+'_dirty')){try{localStorage.setItem(rz.ckey,JSON.stringify(S));}catch(e){}}});
setInterval(()=>{rzPull();if(rz.needRender&&!rzBusyUI()){rz.needRender=false;render()}},45000);

/* ---- Entrée / sortie d'un utilisateur ---- */
async function rzEnter(user){
  rz.user=user;rz.ckey='revizen_u_'+user.id;rz.version=0;rz.rev=0;
  rz.pseudo=(user.user_metadata&&user.user_metadata.pseudo)||(user.email||'').split('@')[0];
  document.getElementById('main').innerHTML='<div class="empty" style="margin-top:20vh"><div class="big">☁️</div>Chargement de ton espace…</div>';
  document.body.classList.remove('rz-auth');
  let cacheRaw=localStorage.getItem(rz.ckey),cache=null;
  try{cache=cacheRaw?JSON.parse(cacheRaw):null}catch(e){}
  const dirty=!!localStorage.getItem(rz.ckey+'_dirty');
  let remote=null,netOk=true;
  try{await rzEnsureProfile();remote=await rzFetchRemote();}catch(e){console.warn(e);netOk=false}
  if(!netOk&&!cache){
    document.getElementById('main').innerHTML=`<div class="card" style="max-width:480px;margin:12vh auto;text-align:center"><div style="font-size:44px">📡</div><h2>Impossible de joindre le serveur</h2><p class="muted">Vérifie ta connexion Internet puis réessaie.</p><button class="btn" onclick="rzEnter(rz.user)">Réessayer</button> <button class="btn ghost" onclick="rzLogout(true)">Se déconnecter</button></div>`;
    return;
  }
  if(remote){
    rz.version=remote.version;
    if(dirty&&cache){S=Object.assign(freshState(),rzMerge(remote.data,cache));rzSchedulePush(300);}
    else S=Object.assign(freshState(),remote.data);
  }else{
    rz.version=0;
    S=cache?Object.assign(freshState(),cache):freshState();
    if(!cache||!S.onboarded){S.profile.name=S.profile.name||rz.pseudo;}
  }
  if(!netOk)rzSetStatus('offline');
  rzNormalize();
  try{localStorage.setItem(rz.ckey,JSON.stringify(S));}catch(e){}
  if(!remote&&netOk){   /* nouveau compte : on crée la ligne cloud tout de suite */
    localStorage.setItem(rz.ckey+'_dirty','1');rz.rev++;rzSchedulePush(100);
  }
  rzSetStatus(netOk?'ok':'offline');
  route={view:'dashboard',sub:null};readHash();
  render();initAI();
  if(!remote&&netOk&&rzLegacyData())setTimeout(rzOfferMigration,400);
}
function rzLeaveLocal(){
  clearTimeout(rz.timer);rz.user=null;rz.version=0;S=freshState();rzNormalize();
}
async function rzLogout(force){
  if(rz.user&&!force){
    toast('Déconnexion…');
    await rzFlush();
    if(localStorage.getItem(rz.ckey+'_dirty')&&!confirmBox('Des modifications ne sont pas encore envoyées au serveur (pas de connexion ?). Si tu te déconnectes maintenant, elles resteront sur cet appareil mais ne seront pas sur tes autres appareils. Se déconnecter quand même ?'))return;
  }
  const key=rz.ckey,wasDirty=key&&localStorage.getItem(key+'_dirty');
  try{await rz.sb.auth.signOut();}catch(e){}
  if(key&&!wasDirty){localStorage.removeItem(key);}   /* copie locale inutile : tout est dans le cloud (ordinateur partagé = rien ne reste) */
  rzLeaveLocal();rzShowAuth('landing');
}
async function rzEnsureProfile(){
  const {data,error}=await rz.sb.from('profiles').select('id,pseudo').eq('id',rz.user.id).maybeSingle();
  if(error)throw error;
  if(data){rz.pseudo=data.pseudo||rz.pseudo;return}
  const pseudo=String(rz.pseudo||'Élève').slice(0,30).padEnd(2,'_');
  const ins=await rz.sb.from('profiles').insert({id:rz.user.id,pseudo});
  if(ins.error)throw ins.error;
}

/* ---- Migration des anciennes données du navigateur (localStorage) ---- */
function rzLegacyData(){
  try{const raw=localStorage.getItem(RZ_KEY_LEGACY);if(!raw)return null;const d=JSON.parse(raw);
    if(d&&d.onboarded)return {raw,d};}catch(e){}
  return null;
}
function rzLegacyCounts(d){return `${(d.homework||[]).length} devoir(s), ${(d.fiches||[]).length} fiche(s), ${(d.decks||[]).length} paquet(s) de flashcards, ${(d.chapters||[]).length} chapitre(s), ${(d.sessions||[]).length} séance(s) au planning`}
function rzOfferMigration(){
  const L=rzLegacyData();if(!L)return;
  modal(`<h3>📦 Retrouver mes données</h3>
    <p class="muted" style="font-size:14px;margin-bottom:10px">J\u2019ai trouvé des données RéviZen déjà enregistrées sur cet appareil :</p>
    <p style="margin-bottom:14px"><b>${esc(rzLegacyCounts(L.d))}</b></p>
    <p class="muted" style="font-size:13.5px;margin-bottom:16px">Je peux les copier dans ton compte. Elles ne seront retirées de cet appareil <b>qu\u2019après avoir vérifié</b> que tout est bien arrivé en ligne (et une copie de sécurité est gardée).</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Plus tard</button>
    <button class="btn" onclick="rzMigrateLegacy()">📥 Importer mes données</button></div>`);
}
async function rzMigrateLegacy(){
  const L=rzLegacyData();if(!L){closeModal();return}
  const cloudEmpty=!S.onboarded&&!S.homework.length&&!S.fiches.length&&!S.decks.length;
  const before=jclone(S);
  S=Object.assign(freshState(),cloudEmpty?L.d:rzMerge(before,Object.assign(freshState(),L.d)));
  rzNormalize();
  const expected=jclone(S);
  toast('Transfert en cours…');
  try{
    try{localStorage.setItem(rz.ckey,JSON.stringify(S));localStorage.setItem(rz.ckey+'_dirty','1');}catch(e){}
    rz.rev++;rz.pushing=false;await rzPush();
    if(localStorage.getItem(rz.ckey+'_dirty'))throw new Error('envoi incomplet');
    const remote=await rzFetchRemote();           /* vérification : on relit ce qui est en ligne */
    if(!remote||!deepEq(jclone(remote.data),expected))throw new Error('vérification échouée');
    localStorage.setItem(RZ_KEY_LEGACY+'_backup_migrated',L.raw);   /* copie de sécurité */
    localStorage.removeItem(RZ_KEY_LEGACY);
    closeModal();render();confetti(.6);toast('Données transférées et vérifiées ✓');
  }catch(e){
    console.warn(e);
    S=Object.assign(freshState(),before);rzNormalize();
    try{localStorage.setItem(rz.ckey,JSON.stringify(S));}catch(_){}
    closeModal();render();
    toast('Le transfert n\u2019a pas pu être vérifié : tes anciennes données restent intactes sur cet appareil.');
  }
}

/* ---- Écrans de connexion ---- */
function rzAuthShell(inner){
  document.body.classList.add('rz-auth');
  document.getElementById('main').innerHTML=`<div class="auth-wrap"><div class="card auth-card">
    <div style="text-align:center"><div class="logo-big">🎯</div><h1 style="font-size:30px;margin:6px 0 2px">RéviZen</h1>
    <p class="muted" style="margin:0 0 20px;font-size:14px">Organise · Révise · Réussis</p></div>${inner}</div></div>`;
}
function rzShowAuth(tab,msg){
  document.getElementById('sidebar').innerHTML='';
  const note=msg?`<div class="ai-box" style="margin-bottom:14px">${msg}</div>`:'';
  if(tab==='landing'){
    rzAuthShell(`${note}<p style="text-align:center;margin-bottom:16px">Bienvenue ! Pour retrouver tes devoirs, tes fiches et tes manuels sur tous tes appareils, utilise ton compte.</p>
      <button class="btn" style="width:100%;justify-content:center;padding:14px;font-size:16px" onclick="rzShowAuth('signup')">✨ Créer un compte</button>
      <button class="btn ghost" style="width:100%;justify-content:center;padding:14px;font-size:16px;margin-top:10px" onclick="rzShowAuth('login')">🔑 Se connecter</button>`);
  }else if(tab==='signup'){
    rzAuthShell(`${note}<h2 style="font-size:20px;margin-bottom:12px">Créer un compte</h2>
      <label class="fld"><span>Pseudo</span><input class="input" id="au-pseudo" maxlength="30" autocomplete="nickname" placeholder="Ton pseudo"></label>
      <label class="fld"><span>Adresse e-mail</span><input class="input" id="au-email" type="email" autocomplete="email" placeholder="toi@exemple.fr"></label>
      <label class="fld"><span>Mot de passe <span class="faint">(8 caractères minimum)</span></span><input class="input" id="au-pw" type="password" autocomplete="new-password"></label>
      <label class="fld"><span>Confirmer le mot de passe</span><input class="input" id="au-pw2" type="password" autocomplete="new-password" onkeydown="if(event.key==='Enter')rzDoSignup()"></label>
      <div id="au-err" class="auth-err"></div>
      <button class="btn" id="au-go" style="width:100%;justify-content:center" onclick="rzDoSignup()">Créer mon compte</button>
      <p style="text-align:center;margin-top:14px;font-size:14px"><a href="#" onclick="rzShowAuth('login');return false">J\u2019ai déjà un compte</a> · <a href="#" onclick="rzShowAuth('landing');return false">Retour</a></p>`);
  }else if(tab==='login'){
    rzAuthShell(`${note}<h2 style="font-size:20px;margin-bottom:12px">Se connecter</h2>
      <label class="fld"><span>Adresse e-mail</span><input class="input" id="au-email" type="email" autocomplete="email"></label>
      <label class="fld"><span>Mot de passe</span><input class="input" id="au-pw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')rzDoLogin()"></label>
      <div id="au-err" class="auth-err"></div>
      <button class="btn" id="au-go" style="width:100%;justify-content:center" onclick="rzDoLogin()">Se connecter</button>
      <p style="text-align:center;margin-top:14px;font-size:14px"><a href="#" onclick="rzShowAuth('forgot');return false">Mot de passe oublié ?</a></p>
      <p style="text-align:center;font-size:14px"><a href="#" onclick="rzShowAuth('signup');return false">Créer un compte</a> · <a href="#" onclick="rzShowAuth('landing');return false">Retour</a></p>`);
  }else if(tab==='forgot'){
    rzAuthShell(`${note}<h2 style="font-size:20px;margin-bottom:6px">Mot de passe oublié</h2>
      <p class="muted" style="font-size:14px;margin-bottom:12px">Entre ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.</p>
      <label class="fld"><span>Adresse e-mail</span><input class="input" id="au-email" type="email" autocomplete="email" onkeydown="if(event.key==='Enter')rzDoForgot()"></label>
      <div id="au-err" class="auth-err"></div>
      <button class="btn" id="au-go" style="width:100%;justify-content:center" onclick="rzDoForgot()">Envoyer le lien</button>
      <p style="text-align:center;margin-top:14px;font-size:14px"><a href="#" onclick="rzShowAuth('login');return false">Retour à la connexion</a></p>`);
  }else if(tab==='recovery'){
    rzAuthShell(`<h2 style="font-size:20px;margin-bottom:6px">Nouveau mot de passe</h2>
      <label class="fld"><span>Nouveau mot de passe <span class="faint">(8 caractères minimum)</span></span><input class="input" id="au-pw" type="password" autocomplete="new-password"></label>
      <label class="fld"><span>Confirmer</span><input class="input" id="au-pw2" type="password" autocomplete="new-password" onkeydown="if(event.key==='Enter')rzDoRecovery()"></label>
      <div id="au-err" class="auth-err"></div>
      <button class="btn" id="au-go" style="width:100%;justify-content:center" onclick="rzDoRecovery()">Enregistrer</button>`);
  }
  const f=document.querySelector('.auth-card input');if(f)setTimeout(()=>f.focus(),30);
}
function rzErr(m){const e=document.getElementById('au-err');if(e)e.textContent=m||''}
function rzBusy(b){const g=document.getElementById('au-go');if(g)g.disabled=b}
const rzEmailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
function rzRedirect(){return location.origin+location.pathname}
async function rzDoSignup(){
  const pseudo=document.getElementById('au-pseudo').value.trim(),email=document.getElementById('au-email').value.trim().toLowerCase(),
    pw=document.getElementById('au-pw').value,pw2=document.getElementById('au-pw2').value;
  if(pseudo.length<2||pseudo.length>30)return rzErr('Choisis un pseudo de 2 à 30 caractères.');
  if(!rzEmailOk(email))return rzErr('Cette adresse e-mail ne semble pas valide.');
  if(pw.length<8)return rzErr('Le mot de passe doit faire au moins 8 caractères.');
  if(pw!==pw2)return rzErr('Les deux mots de passe sont différents.');
  rzErr('');rzBusy(true);
  try{
    const {data,error}=await rz.sb.auth.signUp({email,password:pw,options:{data:{pseudo},emailRedirectTo:rzRedirect()}});
    if(error)throw error;
    if(data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0)throw new Error('already registered');
    if(data.session){/* confirmation e-mail désactivée : onAuthStateChange nous connecte */}
    else rzShowAuth('login','📧 Compte créé ! Vérifie ta boîte mail (et les spams) et clique sur le lien de confirmation, puis connecte-toi.');
  }catch(e){rzErr(rzFriendly(e));rzBusy(false)}
}
async function rzDoLogin(){
  const email=document.getElementById('au-email').value.trim().toLowerCase(),pw=document.getElementById('au-pw').value;
  if(!rzEmailOk(email)||!pw)return rzErr('Entre ton e-mail et ton mot de passe.');
  rzErr('');rzBusy(true);
  try{
    const {data,error}=await rz.sb.auth.signInWithPassword({email,password:pw});
    if(error)throw error;
    if(data&&data.user&&!rz.user)await rzEnter(data.user);
  }catch(e){rzErr(rzFriendly(e));rzBusy(false)}
}
async function rzDoForgot(){
  const email=document.getElementById('au-email').value.trim().toLowerCase();
  if(!rzEmailOk(email))return rzErr('Entre une adresse e-mail valide.');
  rzErr('');rzBusy(true);
  try{
    const {error}=await rz.sb.auth.resetPasswordForEmail(email,{redirectTo:rzRedirect()});
    if(error)throw error;
    rzShowAuth('login','📧 Si un compte existe avec cet e-mail, un lien de réinitialisation vient d\u2019être envoyé. Pense à vérifier les spams.');
  }catch(e){rzErr(rzFriendly(e));rzBusy(false)}
}
async function rzDoRecovery(){
  const pw=document.getElementById('au-pw').value,pw2=document.getElementById('au-pw2').value;
  if(pw.length<8)return rzErr('Le mot de passe doit faire au moins 8 caractères.');
  if(pw!==pw2)return rzErr('Les deux mots de passe sont différents.');
  rzBusy(true);
  try{
    const {error}=await rz.sb.auth.updateUser({password:pw});if(error)throw error;
    rz.recovery=false;toast('Mot de passe modifié ✓');
    const {data}=await rz.sb.auth.getSession();
    if(data.session&&!rz.user)await rzEnter(data.session.user);
  }catch(e){rzErr(rzFriendly(e));rzBusy(false)}
}

/* ---- Compte (Paramètres) ---- */
function rzOpenPw(){
  modal(`<h3>🔑 Changer mon mot de passe</h3>
    <label class="fld"><span>Nouveau mot de passe (8 caractères min.)</span><input class="input" id="pw-new" type="password" autocomplete="new-password"></label>
    <label class="fld"><span>Confirmer</span><input class="input" id="pw-new2" type="password" autocomplete="new-password"></label>
    <div id="au-err" class="auth-err"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" onclick="rzSavePw()">Enregistrer</button></div>`);
}
async function rzSavePw(){
  const a=document.getElementById('pw-new').value,b=document.getElementById('pw-new2').value;
  if(a.length<8)return rzErr('8 caractères minimum.');if(a!==b)return rzErr('Les deux mots de passe sont différents.');
  try{const {error}=await rz.sb.auth.updateUser({password:a});if(error)throw error;closeModal();toast('Mot de passe modifié ✓');}
  catch(e){rzErr(rzFriendly(e))}
}
async function rzSavePseudo(){
  const p=document.getElementById('acc-pseudo').value.trim();
  if(p.length<2||p.length>30){toast('Pseudo : 2 à 30 caractères');return}
  const {error}=await rz.sb.from('profiles').update({pseudo:p}).eq('id',rz.user.id);
  if(error){toast('Impossible de changer le pseudo');return}
  rz.pseudo=p;toast('Pseudo enregistré ✓');render();
}
function rzAccountCard(){
  if(!rz.enabled)return `<div class="card" style="margin-bottom:16px"><h3 style="font-size:17px;margin-bottom:8px">🔐 Mon compte</h3>
    <p class="muted" style="font-size:13.5px">Les comptes en ligne ne sont pas encore activés sur ce site : tes données restent sur cet appareil. (Voir le fichier <b>README</b> pour brancher Supabase.)</p></div>`;
  const legacy=rzLegacyData();
  return `<div class="card" style="margin-bottom:16px"><h3 style="font-size:17px;margin-bottom:12px">🔐 Mon compte</h3>
    <label class="fld"><span>Pseudo</span><div class="row" style="gap:8px;flex-wrap:nowrap"><input class="input" id="acc-pseudo" maxlength="30" value="${esc(rz.pseudo)}"><button class="btn sm" onclick="rzSavePseudo()">Enregistrer</button></div></label>
    <label class="fld"><span>Adresse e-mail</span><input class="input" value="${esc(rz.user.email||'')}" disabled></label>
    <p class="muted" style="font-size:13.5px;margin-bottom:12px" id="rz-sync2">${rzStatusHtml()}</p>
    <div class="row"><button class="btn ghost" onclick="rzOpenPw()">🔑 Changer mon mot de passe</button><button class="btn ghost" onclick="rzLogout()">🚪 Se déconnecter</button></div>
    ${legacy?`<div class="ai-box" style="margin-top:14px">📦 Des anciennes données sont encore sur cet appareil (${esc(rzLegacyCounts(legacy.d))}). <button class="btn sm" style="margin-left:8px" onclick="rzOfferMigration()">Les importer</button></div>`:''}
  </div>`;
}

/* ============================== BOOT ============================== */
async function RZ_BOOT(){
  const cfg=rzCfg();
  const recovery=/type=recovery/.test(location.hash);
  if(!cfg){rz.enabled=false;rzNormalize();readHash();render();initAI();return}
  rz.enabled=true;
  rz.sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  window.__rz=rz;
  document.body.classList.add('rz-auth');
  rz.sb.auth.onAuthStateChange((ev,sess)=>{
    setTimeout(async()=>{   /* jamais d'await supabase directement dans le callback */
      if(ev==='PASSWORD_RECOVERY'){rz.recovery=true;rzShowAuth('recovery');}
      else if(ev==='SIGNED_IN'&&sess&&!rz.recovery&&(!rz.user||rz.user.id!==sess.user.id)){await rzEnter(sess.user);}
      else if(ev==='SIGNED_OUT'&&rz.user){rzLeaveLocal();rzShowAuth('landing');}
    },0);
  });
  if(recovery){rz.recovery=true;rzShowAuth('recovery');return}
  try{
    const {data}=await rz.sb.auth.getSession();
    if(data&&data.session){if(!rz.user)await rzEnter(data.session.user);}
    else rzShowAuth('landing');
  }catch(e){rzShowAuth('landing','Connexion au serveur impossible pour le moment.');}
}
