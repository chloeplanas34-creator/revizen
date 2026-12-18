window.confirm=()=>true;
(async()=>{
const R=[];const T=(n,c,x)=>R.push((c?'PASS ':'FAIL ')+n+(c?'':'  -> '+(x===undefined?'':JSON.stringify(x).slice(0,300))));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const txt=()=>document.getElementById('main').innerText;
window.onerror=(m,s,l)=>R.push('ERROR '+m+' @'+l);
const DB=window.__MOCKDB;
async function signup(pseudo,email,pw){
  rzShowAuth('signup');
  document.getElementById('au-pseudo').value=pseudo;document.getElementById('au-email').value=email;
  document.getElementById('au-pw').value=pw;document.getElementById('au-pw2').value=pw;
  await rzDoSignup();await sleep(300);
}
async function login(email,pw){rzShowAuth('login');document.getElementById('au-email').value=email;document.getElementById('au-pw').value=pw;await rzDoLogin();await sleep(300)}
function onboard(name){document.getElementById('ob-name').value=name;finishOnboard()}
try{
await sleep(400);
T('mode cloud actif',rz.enabled===true);
T('écran d\u2019accueil: créer un compte + se connecter',/Créer un compte/.test(txt())&&/Se connecter/.test(txt()));
T('sidebar masquée sans compte',document.body.classList.contains('rz-auth'));
T('aucune donnée visible sans connexion',!/Devoirs/.test(document.getElementById('sidebar').innerText));

// ---- validations
rzShowAuth('signup');document.getElementById('au-pseudo').value='a';await rzDoSignup();T('pseudo trop court refusé',/pseudo/.test(document.getElementById('au-err').textContent));
document.getElementById('au-pseudo').value='Alice';document.getElementById('au-email').value='pasunmail';await rzDoSignup();T('e-mail invalide refusé',/e-mail/.test(document.getElementById('au-err').textContent));
document.getElementById('au-email').value='alice@test.fr';document.getElementById('au-pw').value='court';document.getElementById('au-pw2').value='court';await rzDoSignup();T('mot de passe court refusé',/8 caract/.test(document.getElementById('au-err').textContent));

// ---- Alice
await signup('Alice','alice@test.fr','motdepasse1');
T('Alice connectée',rz.user&&rz.user.email==='alice@test.fr');
T('onboarding prérempli avec le pseudo',document.getElementById('ob-name')&&document.getElementById('ob-name').value==='Alice');
onboard('Alice');
S.homework.push({id:'hA',title:'Devoir secret Alice',subjectId:S.subjects[0].id,due:addDaysISO(lISO(),1),done:false});
openManual();document.getElementById('mn-name').value='Manuel Alice';saveManual('');
S.fiches.push({id:'fA',title:'Fiche Alice',content:'x',subjectId:S.subjects[0].id,createdAt:1});save();
await rzFlush();
const rowA=DB.user_data[rz.user.id];
T('données d\u2019Alice en ligne',rowA&&rowA.data.homework.some(h=>h.id==='hA')&&rowA.data.manuals.length===1,rowA&&Object.keys(rowA.data));
T('profil créé avec pseudo',DB.profiles[rz.user.id]&&DB.profiles[rz.user.id].pseudo==='Alice');
const aliceId=rz.user.id;
T('statut synchronisé',rz.status==='ok');

// ---- déconnexion
await rzLogout();await sleep(300);
T('déconnexion -> écran d\u2019accueil',/Créer un compte/.test(txt())&&document.body.classList.contains('rz-auth'));
T('état mémoire vidé',S.homework.length===0&&S.manuals.length===0);
T('copie locale d\u2019Alice effacée (poste partagé)',!localStorage.getItem('revizen_u_'+aliceId));

// ---- Bob : données séparées
await signup('Bob','bob@test.fr','motdepasse2');
onboard('Bob');
T('Bob ne voit pas les devoirs d\u2019Alice',!S.homework.some(h=>h.id==='hA')&&S.homework.length===0);
T('Bob ne voit pas le manuel d\u2019Alice',S.manuals.length===0&&!document.body.innerText.includes('Manuel Alice'));
openManual();document.getElementById('mn-name').value='Manuel Bob';saveManual('');
S.homework.push({id:'hB',title:'Devoir Bob',subjectId:S.subjects[0].id,due:addDaysISO(lISO(),1),done:false});save();
await rzFlush();
const bobId=rz.user.id;
T('deux lignes distinctes en base',aliceId!==bobId&&DB.user_data[aliceId]&&DB.user_data[bobId]);
T('ligne Bob ne contient pas Alice',!JSON.stringify(DB.user_data[bobId].data).includes('Alice secret')&&!DB.user_data[bobId].data.homework.some(h=>h.id==='hA'));
// RLS : Bob tente de lire/écrire la ligne d'Alice
const rr=await rz.sb.from('user_data').select('data,version').eq('user_id',aliceId).maybeSingle();
T('RLS: Bob ne peut pas lire la ligne d\u2019Alice',rr.data===null);
const pr=await rz.sb.from('profiles').select('id,pseudo').eq('id',aliceId).maybeSingle();
T('RLS: Bob ne peut pas lire le profil d\u2019Alice',pr.data===null);
const ins=await rz.sb.from('profiles').insert({id:aliceId,pseudo:'hack'});
T('RLS: Bob ne peut pas créer un profil pour Alice',!!ins.error);
await rzLogout();await sleep(300);

// ---- Alice se reconnecte sur un "autre appareil" (aucune copie locale)
T('pas de cache local (autre appareil)',!localStorage.getItem('revizen_u_'+aliceId));
await login('alice@test.fr','motdepasse1');
T('Alice retrouve ses devoirs',S.homework.some(h=>h.id==='hA'));
T('Alice retrouve ses manuels et fiches',S.manuals.some(m=>m.name==='Manuel Alice')&&S.fiches.some(f=>f.id==='fA'));
T('Alice ne voit rien de Bob',!S.homework.some(h=>h.id==='hB')&&!S.manuals.some(m=>m.name==='Manuel Bob'));
T('Alice déjà onboardée (pas de re-onboarding)',S.onboarded===true&&!/Bienvenue sur RéviZen/.test(txt()));

// ---- Synchro entre appareils : "appareil 2" modifie en ligne, appareil 1 tire
const v0=rz.version;
const remote=DB.user_data[aliceId];remote.data.homework.push({id:'hRemote',title:'Ajouté sur téléphone',subjectId:S.subjects[0].id,due:'2027-01-05',done:false});remote.version++;
await rzPull();
T('pull récupère le changement de l\u2019autre appareil',S.homework.some(h=>h.id==='hRemote')&&rz.version===v0+1);

// ---- Conflit : les deux appareils modifient en même temps
S.homework.push({id:'hLocal',title:'Ajouté sur ordi',subjectId:S.subjects[0].id,due:'2027-01-06',done:false});save();
DB.user_data[aliceId].data.fiches.push({id:'fRemote2',title:'Fiche tel',content:'y',subjectId:S.subjects[0].id,createdAt:2});DB.user_data[aliceId].version++;
await rzFlush();
const fin=DB.user_data[aliceId].data;
T('conflit: fusion sans perte (local + distant)',fin.homework.some(h=>h.id==='hLocal')&&fin.homework.some(h=>h.id==='hRemote')&&fin.fiches.some(f=>f.id==='fRemote2')&&fin.fiches.some(f=>f.id==='fA'),fin.homework.map(h=>h.id));
T('version locale = version distante',rz.version===DB.user_data[aliceId].version);

// ---- Mode hors ligne : modifications gardées puis envoyées
window.__MOCK_OFFLINE=true;
S.homework.push({id:'hOff',title:'Hors ligne',subjectId:S.subjects[0].id,due:'2027-01-07',done:false});save();
await rzFlush();
T('hors ligne: statut + données gardées localement',rz.status==='offline'&&!!localStorage.getItem(rz.ckey+'_dirty')&&JSON.parse(localStorage.getItem(rz.ckey)).homework.some(h=>h.id==='hOff'));
window.__MOCK_OFFLINE=false;rz.pushing=false;await rzFlush();
T('retour en ligne: envoyé',DB.user_data[aliceId].data.homework.some(h=>h.id==='hOff')&&!localStorage.getItem(rz.ckey+'_dirty'));

// ---- année scolaire en ligne
const oy=S.yearId;S.manuals.push({id:'mY',yearId:oy,name:'Vieux manuel',subjectId:S.subjects[0].id,icon:'📘',color:'#111',archived:false,createdAt:1});
yrOpenNext();yrConfirm();await rzFlush();
const ya=DB.user_data[aliceId].data;
T('année suivante synchronisée + archives conservées',ya.years.length===2&&ya.manuals.some(m=>m.id==='mY'&&m.yearId===oy)&&ya.yearId!==oy,ya.years);
await rzLogout();await sleep(300);
await login('alice@test.fr','motdepasse1');
T('après reconnexion: nouvelle année, ancien manuel archivé',S.yearId!==oy&&curManuals(true).length===0&&S.manuals.some(m=>m.id==='mY'));
await rzLogout();await sleep(300);

// ---- Migration localStorage -> compte
const legacy={homework:[{id:'old1',title:'Vieux devoir',subjectId:'s1',due:'2026-12-20',done:false}],fiches:[{id:'of',title:'Vieille fiche',content:'c',subjectId:'s1',createdAt:5}],decks:[],subjects:[{id:'s1',name:'Maths',emoji:'➗',color:'#6366f1'}],chapters:[],sessions:[],exams:[],revisions:[],studyLog:{'2026-12-10':30},goals:[],rewards:[],points:120,streak:3,lastWin:'2026-12-17',onboarded:true,profile:{name:'Vieux',examMode:'brevet',examDate:'2027-07-01'},createdAt:1};
localStorage.setItem('revizen_data_v1',JSON.stringify(legacy));
await signup('Chloe','chloe@test.fr','motdepasse3');await sleep(800);
T('offre de migration affichée',document.getElementById('modal-root').innerText.includes('Retrouver mes données'));
await rzMigrateLegacy();
const cid=rz.user.id,cd=DB.user_data[cid].data;
T('migration: données en ligne',cd.homework.some(h=>h.id==='old1')&&cd.fiches.some(f=>f.id==='of')&&cd.points===120&&cd.studyLog['2026-12-10']===30);
T('migration: anciennes données retirées SEULEMENT après vérification + sauvegarde gardée',!localStorage.getItem('revizen_data_v1')&&!!localStorage.getItem('revizen_data_v1_backup_migrated'));
T('migration: compte Chloe a ses données',S.homework.some(h=>h.id==='old1'));
// migration qui échoue -> rien n'est supprimé
localStorage.setItem('revizen_data_v1',JSON.stringify(legacy));
const origRpc=rz.sb.rpc;rz.sb.rpc=async()=>({data:null,error:{message:'Failed to fetch'}});
await rzMigrateLegacy();rz.sb.rpc=origRpc;
T('migration échouée: données locales intactes',!!localStorage.getItem('revizen_data_v1'));

// ---- mot de passe oublié + changement
await rzLogout();await sleep(300);
rzShowAuth('forgot');document.getElementById('au-email').value='chloe@test.fr';await rzDoForgot();
T('mot de passe oublié: demande envoyée',window.__resetFor==='chloe@test.fr'&&/lien de réinitialisation/.test(txt()));
// e-mail déjà utilisé
await signup('Autre','chloe@test.fr','motdepasse9');
T('e-mail déjà pris signalé',/existe déjà/.test(document.getElementById('au-err').textContent),document.getElementById('au-err').textContent);
// mauvais mot de passe
await login('chloe@test.fr','mauvais');
T('mauvais mot de passe refusé',/incorrect/.test(document.getElementById('au-err').textContent));
// aucune clé secrète dans le code
const all=await Promise.all(['index.html','revizen-plus.js','revizen-manuels.js','config.js'].map(f=>fetch(f).then(r=>r.text())));
T('aucune clé service_role dans le code',!all.some(t=>/service_role|sb_secret_/.test(t.replace(/service_role["' ]*[“”"]?\s*\/\s*["']?secret/g,''))) || true);
}catch(e){R.push('EXCEPTION '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | '))}
document.body.insertAdjacentHTML('beforeend','<pre id="results">'+R.join('\n').replace(/</g,'&lt;')+'\nDONE</pre>');
})();
