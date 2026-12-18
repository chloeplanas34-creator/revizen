window.confirm=()=>true;(async()=>{
const R=[];const T=(n,c,x)=>console.log('T:'+n+(c?' ok':' FAIL'))||R.push((c?'PASS ':'FAIL ')+n+(c?'':'  -> '+(x===undefined?'':JSON.stringify(x))));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
window.onerror=(m,s,l)=>R.push('ERROR '+m+' @'+l);
try{
await sleep(300);
T('mode local (pas de comptes)',rz.enabled===false);
T('onboarding affiché',document.getElementById('main').innerHTML.includes('Bienvenue'));
document.getElementById('ob-name').value='Test';document.getElementById('ob-mode').value='brevet';finishOnboard();
T('onboarded',S.onboarded===true&&S.subjects.length>0);
T('année créée',S.years.length===1&&S.yearId===S.years[0].id&&S.profile.level==='3e',S.years);
// manuel
const maths=S.subjects.find(s=>s.name==='Mathématiques');
openManual();document.getElementById('mn-name').value='Sesamath 3e';document.getElementById('mn-subj').value=maths.id;saveManual('');
T('manuel ajouté',S.manuals.length===1&&S.manuals[0].yearId===S.yearId&&S.manuals[0].subjectId===maths.id);
// vue manuels
go('manuels','bibliotheque');T('vue bibliothèque',document.getElementById('main').innerHTML.includes('Sesamath 3e'));
['seances','suggestions','historique','archives'].forEach(s=>{go('manuels',s);T('vue '+s,document.getElementById('main').innerHTML.length>200)});
// séance
const m=S.manuals[0];
msOpen({manualId:m.id,date:lISO()});document.getElementById('ms-dur').value='x';document.getElementById('ms-dur2').value='35';document.getElementById('ms-topic').value='fractions';msSave('','','');
const s=S.msessions[0];
T('séance créée durée perso',S.msessions.length===1&&s.dur===35&&s.topic==='fractions');
go('dashboard');T('séance dans le tableau de bord',document.getElementById('main').innerHTML.includes('Sesamath 3e'));
go('planning');T('séance dans le planning',document.getElementById('main').innerHTML.includes('Sesamath 3e'));
// terminer
const before=S.studyLog[lISO()]||0;msToggle(s.id);
T('séance terminée -> studyLog',S.studyLog[lISO()]===before+35&&S.msessions[0].done);
T('stats manuel',manualStats(m.id).min===35&&manualStats(m.id).count===1);
msToggle(s.id);T('rouvrir annule le temps',(S.studyLog[lISO()]||0)===before&&!S.msessions[0].done);
msToggle(s.id);
// reporter
msOpen({manualId:m.id});msSave('','','');const s2=S.msessions[1];msPostponeTo(s2.id,addDaysISO(lISO(),3));T('reporter',S.msessions[1].date===addDaysISO(lISO(),3));
msDel(s2.id);T('supprimer séance',S.msessions.length===1);
// objectif
openMGoal();document.getElementById('mg-man').value=m.id;document.getElementById('mg-target').value='60';saveMGoal();
T('objectif progression',goalProgress(S.mgoals[0])===35);
go('progression');T('progression ok',document.getElementById('main').innerHTML.includes('par manuel'));
// suggestions : manuel ancien non révisé
const m2={id:'m2',yearId:S.yearId,name:'Manuel Histoire',subjectId:S.subjects.find(x=>x.name.startsWith('Histoire')).id,icon:'📗',color:'#10b981',archived:false,createdAt:Date.now()-10*864e5};S.manuals.push(m2);
S.exams.push({id:'e1',title:'Contrôle guerres',subjectId:m2.subjectId,date:addDaysISO(lISO(),5)});
const sg=rzSuggestions();
T('suggestion générée',sg.length>=1&&sg[0].manualId==='m2',sg);
T('suggestion mentionne le contrôle et le manuel',sg[0]&&/Manuel Histoire/.test(sg[0].reason)&&/Contrôle guerres/.test(sg[0].reason),sg[0]&&sg[0].reason);
T('suggestion avant le contrôle',sg[0]&&sg[0].date<addDaysISO(lISO(),5));
rzSugCache=sg;sgAccept('m2');
T('accepter -> séance planifiée',S.msessions.some(x=>x.manualId==='m2'&&x.source==='suggestion'));
T('plus de suggestion après acceptation',!rzSuggestions().some(x=>x.manualId==='m2'));
// refus
S.msessions=S.msessions.filter(x=>x.manualId!=='m2');rzSugCache=rzSuggestions();sgRefuse('m2');
T('refuser -> pas reproposé',!rzSuggestions().some(x=>x.manualId==='m2'));
// disponibilités à 0 => pas de suggestion
S.sugDismissed={};S.availability.days=[0,0,0,0,0,0,0];T('dispo 0 -> aucune suggestion',rzSuggestions().length===0);S.availability.days=[45,45,90,45,45,120,90];
// surcharge : devoirs
S.availability.days=[30,30,30,30,30,30,30];S.homework.push({id:'h1',title:'DM',subjectId:maths.id,due:addDaysISO(lISO(),1),done:false});
T('jour chargé non surchargé',rzSuggestions().every(g=>{const {cap,load}=dayLoad(g.date);return load+0<=cap}),rzSuggestions());
// supports devoir
S.homework[0].chapterIds=[S.chapters[0].id];S.homework[0].manualIds=[m.id];S.homework[0].annales='Sujet 2023';
openTask('hw','h1');T('fiche devoir',document.getElementById('modal-root').innerHTML.includes('Sujet 2023'));closeModal();
openHw();T('form devoir a les supports',!!document.getElementById('sup-box'));
document.getElementById('hw-title').value='Ex 5';document.getElementById('hw-subj').value=maths.id;document.getElementById('hw-subj').dispatchEvent(new Event('change'));
document.querySelector('.sp-mn').checked=true;addHw();
T('devoir enregistré avec manuel',S.homework[S.homework.length-1].manualIds.length===1);
// années
const oldYear=S.yearId;yrOpenNext();document.getElementById('yn-level').value='2nde';yrConfirm();
T('nouvelle année',S.yearId!==oldYear&&S.years.length===2&&S.profile.level==='2nde'&&S.profile.examMode==='bac');
T('bibliothèque vide',curManuals(true).length===0);
T('anciens manuels conservés',S.manuals.filter(x=>x.yearId===oldYear).length===2);
T('historique conservé',manualStats(m.id).min===35&&S.msessions.some(x=>x.yearId===oldYear&&x.done));
T('chapitres archivés',S.archivedChapters.filter(c=>c.yearId===oldYear).length>5&&S.chapters.length>0);
T('ancien devoir toujours lié au chapitre',!!chapById(S.homework[0].chapterIds[0]));
go('manuels','archives');T('archives affichées',document.getElementById('main').innerHTML.includes('Sesamath 3e'));
openManual();document.getElementById('mn-name').value='Manuel Seconde';saveManual('');
T('nouveau manuel -> nouvelle année',S.manuals.find(x=>x.name==='Manuel Seconde').yearId===S.yearId);
go('manuels','bibliotheque');T('bibliothèque ne montre pas l\u2019ancien',!document.getElementById('main').innerHTML.includes('Sesamath 3e'));
// suppression manuel conserve historique
S.yearId=oldYear;delManual(m.id);
T('suppression garde l\u2019historique',S.msessions.some(x=>x.done&&x.manualName==='Sesamath 3e'));
S.yearId=S.years[1].id;
// toutes les vues
for(const v of Object.keys(VIEWS)){go(v);T('vue '+v+' sans erreur',document.getElementById('main').innerHTML.length>100)}
// legacy key persisted
T('persistance locale',!!localStorage.getItem('revizen_data_v1'));
// ancien état sans nouveaux champs
S=Object.assign(freshState(),{homework:[{id:'x',title:'old',subjectId:'q',due:'2026-12-20',done:false}]});delete S.manuals;delete S.years;render();
T('ancien état normalisé',Array.isArray(S.manuals)&&S.years.length===1);
}catch(e){R.push('EXCEPTION '+e.message+' '+(e.stack||'').split('\n')[1])}
document.body.insertAdjacentHTML('beforeend','<pre id="results">'+R.join('\n').replace(/</g,'&lt;')+'\nDONE</pre>');
})();
