/* =====================================================================
   RéviZen+ (2/2) : manuels, séances, suggestions, supports des devoirs,
   années scolaires, intégration dans les vues existantes.
   ===================================================================== */

/* ============================== MANUELS ============================== */
const MN_ICONS=['📘','📗','📙','📕','📓','📖','🧮','🔬','🌍','🇬🇧','🇪🇸','🎨','🎵','⚽','💻','🧪'];
function curManuals(includeArchived){return S.manuals.filter(m=>m.yearId===S.yearId&&(includeArchived||!m.archived))}
function mnSubjTag(sid){const s=subj(sid);return s?`<span class="subject-tag" style="background:${s.color}22;color:${s.color}">${esc(s.emoji)} ${esc(s.name)}</span>`:''}

function openManual(id){
  if(!S.subjects.length){toast('Ajoute d\u2019abord une matière ⚙️');go('parametres');return}
  const m=id?manualById(id):null;
  const s0=m?subj(m.subjectId):S.subjects[0];
  const col=m?m.color:(s0?s0.color:COLORS[0]),ic=m?m.icon:(s0?s0.emoji:'📘');
  modal(`<h3>${m?'✏️ Modifier':'📖 Nouveau'} manuel</h3>
    <label class="fld"><span>Nom du manuel</span><input class="input" id="mn-name" value="${esc(m?m.name:'')}" placeholder="Ex : Sesamath Maths 3e" maxlength="80"></label>
    <label class="fld"><span>Matière</span><select class="input" id="mn-subj">${subjectOptions(m?m.subjectId:null)}</select></label>
    <label class="fld"><span>Icône</span></label>
    <div class="row" style="gap:6px;margin:-6px 0 12px">${MN_ICONS.map(i=>`<button type="button" class="mn-pick" style="width:34px;height:34px;border-radius:9px;font-size:18px;background:var(--card-soft);${i===ic?'outline:2px solid var(--primary)':''}" onclick="mnPickIcon(this)">${i}</button>`).join('')}
      <input class="input" id="mn-icon" value="${esc(ic)}" maxlength="2" style="width:62px;text-align:center"></div>
    <label class="fld"><span>Couleur</span></label>
    <div class="row" style="gap:8px;margin:-6px 0 14px">${COLORS.map(c=>`<button type="button" class="mn-col" data-c="${c}" style="width:30px;height:30px;border-radius:9px;background:${c};${c===col?'outline:3px solid var(--ink);outline-offset:2px':''}" onclick="mnPickCol(this)"></button>`).join('')}</div>
    <input type="hidden" id="mn-col" value="${col}">
    <p class="faint" style="font-size:12.5px;margin-bottom:12px">Niveau : ${esc(levelLbl(S.profile.level))} · année ${esc(curYear().label)}. RéviZen n\u2019enregistre que ce que tu écris ici, jamais le contenu du manuel.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button>
    <button class="btn" onclick="saveManual('${id||''}')">Enregistrer</button></div>`);
  setTimeout(()=>{const e=document.getElementById('mn-name');e&&e.focus()},50);
}
function mnPickIcon(b){document.getElementById('mn-icon').value=b.textContent;document.querySelectorAll('.mn-pick').forEach(x=>x.style.outline='none');b.style.outline='2px solid var(--primary)'}
function mnPickCol(b){document.getElementById('mn-col').value=b.dataset.c;document.querySelectorAll('.mn-col').forEach(x=>x.style.outline='none');b.style.outline='3px solid var(--ink)';b.style.outlineOffset='2px'}
function saveManual(id){
  const name=document.getElementById('mn-name').value.trim();if(!name){toast('Donne un nom au manuel');return}
  const o={name,subjectId:document.getElementById('mn-subj').value,icon:document.getElementById('mn-icon').value.trim()||'📘',color:document.getElementById('mn-col').value};
  if(id){const m=manualById(id);if(!m||m.yearId!==S.yearId)return;Object.assign(m,o);
    S.msessions.filter(s=>s.manualId===id).forEach(s=>{s.manualName=name;s.subjectId=o.subjectId});}
  else S.manuals.push(Object.assign({id:uid(),yearId:S.yearId,archived:false,createdAt:Date.now()},o));
  save();closeModal();render();toast('Manuel enregistré ✓');
}
function archiveManual(id,on){const m=manualById(id);if(!m)return;m.archived=on;save();render();toast(on?'Manuel archivé 📦':'Manuel restauré ✓')}
function delManual(id){
  const m=manualById(id);if(!m)return;
  if(!confirmBox(`Supprimer « ${m.name} » ? Ses séances à venir seront supprimées, mais l\u2019historique de révision déjà fait est conservé. (Tu peux aussi l\u2019archiver.)`))return;
  S.msessions=S.msessions.filter(s=>s.manualId!==id||s.done);
  S.msessions.forEach(s=>{if(s.manualId===id){s.manualName=s.manualName||m.name;s.deleted=true}});
  S.mgoals=S.mgoals.filter(g=>g.manualId!==id);
  S.homework.concat(S.exams).forEach(t=>{if(t.manualIds)t.manualIds=t.manualIds.filter(x=>x!==id)});
  S.manuals=S.manuals.filter(x=>x.id!==id);save();render();toast('Manuel supprimé');
}

/* ============================== SÉANCES AVEC MANUELS ============================== */
function msName(s){const m=manualById(s.manualId);return m?m.name:(s.manualName||'Manuel supprimé')}
function msColor(s){const m=manualById(s.manualId);if(m)return m.color;const sj=subj(s.subjectId);return sj?sj.color:'#64748b'}
function msIcon(s){const m=manualById(s.manualId);return m?m.icon:'📖'}
function msItem(s,opts){
  opts=opts||{};const late=!s.done&&s.date<lISO();
  return `<div class="item ${s.done?'done':''}" style="border-left:5px solid ${msColor(s)}">
    <button class="check ${s.done?'on':''}" onclick="msToggle('${s.id}')" title="${s.done?'Rouvrir':'Marquer comme terminée'}">${s.done?'✓':''}</button>
    <div class="ttl"><b>${esc(msIcon(s))} ${esc(msName(s))}</b>
      <div class="meta">${mnSubjTag(s.subjectId)}<span>📅 ${esc(fmtShort(s.date))}${s.time?' · '+esc(s.time):''}</span><span>⏱ ${sessMin(s)} min</span>
      ${s.topic?`<span>📝 ${esc(s.topic)}</span>`:''}
      ${late?'<span class="chip" style="background:var(--red-soft);color:var(--red)">à reporter</span>':''}
      ${s.source==='suggestion'?'<span class="chip" style="background:var(--primary-soft);color:var(--primary-d)">✨ suggérée</span>':''}</div></div>
    ${s.done||opts.readonly?'':`<button class="icon-btn" title="Reporter" onclick="msPostpone('${s.id}')">📅</button>`}
    ${opts.readonly?'':`<button class="icon-btn" title="Modifier" onclick="msOpen({id:'${s.id}'})">✏️</button><button class="icon-btn" title="Supprimer" onclick="msDel('${s.id}')">🗑</button>`}
  </div>`;
}
const MS_DURS=[20,30,45,60];
function msOpen(o){
  o=o||{};const ms=curManuals();
  const s=o.id?S.msessions.find(x=>x.id===o.id):null;
  if(!s&&!ms.length){toast('Ajoute d\u2019abord un manuel 📖');go('manuels','bibliotheque');return}
  const manualId=s?s.manualId:(o.manualId||ms[0].id);
  const date=s?s.date:(o.date||lISO());
  const dur=s?(s.dur||30):(o.dur||30);const custom=!MS_DURS.includes(dur);
  const topic=s?s.topic||'':(o.topic||'');
  const manOpts=ms.concat(s&&!ms.some(m=>m.id===s.manualId)&&manualById(s.manualId)?[manualById(s.manualId)]:[]);
  modal(`<h3>${s?'✏️ Modifier la séance':(o.sug?'✨ Modifier la suggestion':'📅 Programmer une séance')}</h3>
    <label class="fld"><span>Manuel</span><select class="input" id="ms-man">${manOpts.map(m=>`<option value="${m.id}" ${m.id===manualId?'selected':''}>${esc(m.icon)} ${esc(m.name)}</option>`).join('')}</select></label>
    <div class="row"><label class="fld" style="flex:1;min-width:150px"><span>Date</span><input type="date" class="input" id="ms-date" value="${date}"></label>
    <label class="fld" style="flex:1;min-width:120px"><span>Heure (optionnel)</span><input type="time" class="input" id="ms-time" value="${esc(s?s.time||'':(o.time||''))}"></label></div>
    <label class="fld"><span>Durée</span><div class="row" style="gap:8px">
      <select class="input" id="ms-dur" style="flex:1" onchange="document.getElementById('ms-dur2').style.display=this.value==='x'?'':'none'">
        ${MS_DURS.map(d=>`<option value="${d}" ${!custom&&dur===d?'selected':''}>${d} minutes</option>`).join('')}<option value="x" ${custom?'selected':''}>Durée personnalisée…</option></select>
      <input type="number" class="input" id="ms-dur2" min="5" max="480" step="5" value="${custom?dur:45}" style="flex:1;${custom?'':'display:none'}" placeholder="minutes"></div></label>
    <label class="fld"><span>Chapitre ou thème à réviser (optionnel)</span><input class="input" id="ms-topic" maxlength="120" value="${esc(topic)}" placeholder="Ex : les fractions"></label>
    ${s&&s.done?`<label class="fld"><span>Temps réellement passé (min)</span><input type="number" class="input" id="ms-real" min="1" max="600" value="${sessMin(s)}"></label>`:''}
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button>
    <button class="btn" onclick="msSave('${s?s.id:''}','${o.sug||''}','${o.refId||''}')">${s?'Enregistrer':(o.sug?'Ajouter au planning':'Programmer')}</button></div>`);
}
function msSave(id,sugKey,refId){
  const manualId=document.getElementById('ms-man').value,m=manualById(manualId);if(!m)return;
  const date=document.getElementById('ms-date').value;if(!date){toast('Choisis une date');return}
  const sel=document.getElementById('ms-dur').value;
  const dur=sel==='x'?Math.max(5,Math.min(480,+document.getElementById('ms-dur2').value||30)):+sel;
  const fields={manualId,manualName:m.name,subjectId:m.subjectId,date,time:document.getElementById('ms-time').value||'',dur,topic:document.getElementById('ms-topic').value.trim()};
  if(id){
    const s=S.msessions.find(x=>x.id===id);if(!s)return;
    const wasDone=s.done;
    Object.assign(s,fields);
    if(wasDone){const real=Math.max(1,+(document.getElementById('ms-real')||{}).value||s.dur);msAdjustLog(s,real)}
  }else{
    S.msessions.push(Object.assign({id:uid(),yearId:S.yearId,done:false,source:sugKey?'suggestion':'manual',refId:refId||null,createdAt:Date.now()},fields));
  }
  save();closeModal();render();toast(id?'Séance modifiée ✓':'Séance ajoutée au planning ✓');
}
function msAdjustLog(s,real){   /* corrige le temps déjà compté dans l'historique */
  const prev=s.logged||0;if(prev===real)return;
  const k=s.doneAt||lISO();S.studyLog[k]=Math.max(0,(S.studyLog[k]||0)-prev+real);s.logged=real;s.minutes=real;
}
function msToggle(id){
  const s=S.msessions.find(x=>x.id===id);if(!s)return;
  if(!s.done){
    s.done=true;s.doneAt=lISO();s.minutes=s.dur||0;s.logged=s.minutes;s.pts=s.minutes;
    const k=s.doneAt;S.studyLog[k]=(S.studyLog[k]||0)+s.minutes;   /* temps de révision + stats */
    S.points=(S.points||0)+s.pts;registerWin();confetti(.5);toast(`Séance terminée ! +${s.pts} pts 🎉`);
  }else{
    const k=s.doneAt||s.date;S.studyLog[k]=Math.max(0,(S.studyLog[k]||0)-(s.logged||0));
    S.points=Math.max(0,(S.points||0)-(s.pts||0));
    s.done=false;delete s.doneAt;delete s.minutes;delete s.logged;delete s.pts;
  }
  save();render();
}
function msDel(id){if(!confirmBox('Supprimer cette séance ?'))return;
  const s=S.msessions.find(x=>x.id===id);
  if(s&&s.done){const k=s.doneAt||s.date;S.studyLog[k]=Math.max(0,(S.studyLog[k]||0)-(s.logged||0));S.points=Math.max(0,(S.points||0)-(s.pts||0));}
  S.msessions=S.msessions.filter(x=>x.id!==id);save();render();}
function msPostpone(id){
  const s=S.msessions.find(x=>x.id===id);if(!s)return;const t=lISO();
  modal(`<h3>📅 Reporter la séance</h3><p class="muted" style="font-size:14px;margin-bottom:12px">${esc(msName(s))}${s.topic?' · '+esc(s.topic):''}</p>
    <div class="row" style="margin-bottom:12px"><button class="btn sm ghost" onclick="msPostponeTo('${id}','${addDaysISO(t,1)}')">Demain</button>
    <button class="btn sm ghost" onclick="msPostponeTo('${id}','${addDaysISO(s.date<t?t:s.date,2)}')">+2 jours</button>
    <button class="btn sm ghost" onclick="msPostponeTo('${id}','${addDaysISO(s.date<t?t:s.date,7)}')">Dans 1 semaine</button></div>
    <label class="fld"><span>Ou choisis une date</span><input type="date" class="input" id="pp-date" value="${s.date<t?t:addDaysISO(s.date,1)}"></label>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button>
    <button class="btn" onclick="msPostponeTo('${id}',document.getElementById('pp-date').value)">Reporter</button></div>`);
}
function msPostponeTo(id,date){const s=S.msessions.find(x=>x.id===id);if(!s||!date)return;s.date=date;save();closeModal();render();toast('Séance reportée au '+fmtShort(date)+' ✓')}

/* ============================== SUGGESTIONS ============================== */
function dayLoad(date,extra){
  const idx=(parseD(date).getDay()+6)%7;
  let load=S.msessions.filter(s=>!s.done&&s.date===date&&s.yearId===S.yearId).reduce((a,s)=>a+(s.dur||0),0);
  load+=S.sessions.filter(s=>s.day===idx).reduce((a,s)=>a+(s.dur||0),0);                 /* planning hebdo existant */
  const nxt=addDaysISO(date,1);
  load+=20*S.homework.filter(h=>!h.done&&(h.due===nxt||h.due===date)).length;           /* ~20 min par devoir à rendre */
  load+=(extra&&extra[date])||0;
  return {cap:(S.availability.days[idx])||0,load};
}
function rzSuggestions(max){
  max=max||6;const today=lISO();const now=new Date();
  const wanted=S.wantedSubjects;const out=[];
  const cands=[];
  curManuals().forEach(m=>{
    if(wanted.length&&!wanted.includes(m.subjectId))return;
    if(S.sugDismissed[m.id]&&S.sugDismissed[m.id]>=today)return;
    if(S.msessions.some(s=>s.manualId===m.id&&!s.done&&s.date>=today))return;   /* déjà quelque chose de prévu */
    const st=manualStats(m.id);
    const since=st.last?diffDays(st.last,today):diffDays(lISO(new Date(m.createdAt||Date.now())),today);
    let score=since,reasons=[],dur=30,topic='',deadline=null;
    const subjName=(subj(m.subjectId)||{}).name||'';
    if(st.last)reasons.push(`Tu n\u2019as pas révisé avec ton manuel « ${m.name} » depuis ${since} jour${since>1?'s':''}.`);
    else if(since>=3)reasons.push(`Tu n\u2019as encore fait aucune séance avec ton manuel « ${m.name} ».`);
    /* contrôle proche dans la même matière */
    const ex=S.exams.filter(e=>e.subjectId===m.subjectId&&e.date>=today&&diffDays(today,e.date)<=21).sort((a,b)=>a.date.localeCompare(b.date))[0];
    if(ex){const d=diffDays(today,ex.date);score+=(22-d)*1.5;deadline=ex.date;topic=ex.title;if(d<=7)dur=45;
      reasons.push(`Tu as un contrôle « ${ex.title} » ${d===0?'aujourd\u2019hui':d===1?'demain':'dans '+d+' jours'}.`);}
    /* objectif de la semaine en retard */
    const g=S.mgoals.find(g=>g.yearId===S.yearId&&g.kind==='minutes'&&g.period==='week'&&(g.manualId===m.id||!g.manualId));
    if(g){const left=g.target-goalProgress(g);if(left>0){score+=5;dur=Math.max(20,Math.min(60,Math.round(left/5)*5));
      reasons.push(`Ton objectif de la semaine : il te reste ${left} min.`);}}
    if(since>14&&dur<45)dur=45;
    if(!ex){   /* thème : seulement ce que TU as marqué « à revoir » */
      const ch=S.chapters.find(c=>c.subjectId===m.subjectId&&(c.lesson==='red'||c.lesson==='orange'));
      if(ch)topic=ch.name;
    }
    if(!reasons.length)return;
    if(!ex&&!g&&since<3)return;
    cands.push({m,score,dur,topic,reasons,deadline});
  });
  cands.sort((a,b)=>b.score-a.score);
  const extra={},usedDays=new Set();
  for(const c of cands){
    if(out.length>=max)break;
    let best=null;
    for(let off=0;off<7;off++){
      const date=addDaysISO(today,off);
      if(date===today&&now.getHours()>=20)continue;
      if(c.deadline&&date>=c.deadline)continue;
      if(usedDays.has(date))continue;
      const {cap,load}=dayLoad(date,extra);if(cap<=0)continue;
      for(const d of [c.dur,30,20].filter((x,i,a)=>x<=c.dur&&a.indexOf(x)===i)){
        if(cap-load>=d){const sc=off+((load+d)/cap)*4;if(!best||sc<best.sc)best={date,dur:d,sc};break}
      }
    }
    if(!best)continue;
    usedDays.add(best.date);extra[best.date]=(extra[best.date]||0)+best.dur;
    out.push({key:c.m.id,manualId:c.m.id,date:best.date,dur:best.dur,topic:c.topic,reason:c.reasons.join(' '),question:`Pourquoi ne pas prévoir une séance de ${best.dur} minutes ?`});
  }
  return out;
}
let rzSugCache=[];
function sgCard(g,compact){
  const m=manualById(g.manualId);if(!m)return '';
  return `<div class="item" style="flex-wrap:wrap;border-left:5px solid ${m.color};align-items:flex-start">
    <div class="ttl" style="min-width:220px"><b style="white-space:normal">${esc(m.icon)} ${esc(m.name)}</b>
      <div class="meta" style="flex-direction:column;gap:4px;margin-top:4px">
        <span style="color:var(--ink)">${esc(g.reason)} ${esc(g.question)}</span>
        <span>📅 ${esc(fmtDate(g.date))} · ⏱ ${g.dur} min${g.topic?' · 📝 '+esc(g.topic):''}</span></div></div>
    <div class="row" style="gap:6px;width:${compact?'100%':'auto'}"><button class="btn sm green" onclick="sgAccept('${g.key}')">✓ Accepter</button>
    <button class="btn sm ghost" onclick="sgEdit('${g.key}')">✏️ Modifier</button>
    <button class="btn sm ghost" onclick="sgRefuse('${g.key}')">✕ Refuser</button></div></div>`;
}
function sgFind(k){return rzSugCache.find(x=>x.key===k)}
function sgAccept(k){const g=sgFind(k);if(!g)return;const m=manualById(g.manualId);if(!m)return;
  S.msessions.push({id:uid(),yearId:S.yearId,manualId:m.id,manualName:m.name,subjectId:m.subjectId,date:g.date,time:'',dur:g.dur,topic:g.topic,done:false,source:'suggestion',createdAt:Date.now()});
  save();render();toast('Séance ajoutée à ton planning ✓');}
function sgEdit(k){const g=sgFind(k);if(!g)return;msOpen({manualId:g.manualId,date:g.date,dur:g.dur,topic:g.topic,sug:k})}
function sgRefuse(k){S.sugDismissed[k]=addDaysISO(lISO(),3);save();render();toast('Suggestion refusée — je ne te la reproposerai pas avant 3 jours')}

function rzOpenPrefs(){
  const D=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  modal(`<h3>🕒 Mes disponibilités & matières</h3>
    <p class="muted" style="font-size:13.5px;margin-bottom:12px">Temps maximum que tu peux consacrer aux révisions avec tes manuels chaque jour (0 = jamais). Les suggestions en tiennent compte, avec tes devoirs et ton planning, pour ne pas surcharger tes journées.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px">
    ${D.map((d,i)=>`<label class="fld" style="margin:0"><span>${d} (min)</span><input type="number" class="input pf-day" min="0" max="300" step="5" value="${S.availability.days[i]}"></label>`).join('')}</div>
    <label class="fld"><span>Matières que je veux travailler <span class="faint">(aucune coche = toutes)</span></span></label>
    <div class="row" style="gap:8px;margin:-6px 0 14px">${S.subjects.map(s=>`<label class="chip" style="background:${s.color}22;color:${s.color};cursor:pointer"><input type="checkbox" class="pf-sub" value="${s.id}" ${S.wantedSubjects.includes(s.id)?'checked':''}> ${esc(s.emoji)} ${esc(s.name)}</label>`).join('')||'<span class="faint">Aucune matière.</span>'}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" onclick="rzSavePrefs()">Enregistrer</button></div>`);
}
function rzSavePrefs(){
  S.availability.days=[...document.querySelectorAll('.pf-day')].map(i=>Math.max(0,Math.min(300,+i.value||0)));
  S.wantedSubjects=[...document.querySelectorAll('.pf-sub:checked')].map(i=>i.value);
  save();closeModal();render();toast('Préférences enregistrées ✓');
}

/* ============================== OBJECTIFS ============================== */
function openMGoal(){
  const ms=curManuals();
  modal(`<h3>🎯 Objectif de révision</h3>
    <label class="fld"><span>Pour quel manuel ?</span><select class="input" id="mg-man"><option value="">Tous mes manuels</option>${ms.map(m=>`<option value="${m.id}">${esc(m.icon)} ${esc(m.name)}</option>`).join('')}</select></label>
    <div class="row"><label class="fld" style="flex:1;min-width:130px"><span>Type</span><select class="input" id="mg-kind"><option value="minutes">Temps (minutes)</option><option value="sessions">Nombre de séances</option></select></label>
    <label class="fld" style="flex:1;min-width:110px"><span>Objectif</span><input type="number" class="input" id="mg-target" min="1" value="120"></label></div>
    <label class="fld"><span>Période</span><select class="input" id="mg-per"><option value="week">Par semaine</option><option value="month">Par mois</option><option value="year">Sur l\u2019année scolaire</option></select></label>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" onclick="saveMGoal()">Ajouter</button></div>`);
}
function saveMGoal(){
  const t=Math.max(1,+document.getElementById('mg-target').value||0);
  S.mgoals.push({id:uid(),yearId:S.yearId,manualId:document.getElementById('mg-man').value||'',kind:document.getElementById('mg-kind').value,period:document.getElementById('mg-per').value,target:t,createdAt:Date.now()});
  save();closeModal();render();toast('Objectif ajouté 🎯');
}
function delMGoal(id){S.mgoals=S.mgoals.filter(g=>g.id!==id);save();render()}
function mgCard(g,ro){
  const p=goalProgress(g),pct=Math.min(100,Math.round(p/g.target*100)),ok=p>=g.target;
  return `<div class="goal ${ok?'done':''}" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
    <b style="font-size:14px">${ok?'🏆 ':''}${esc(goalLabel(g))}</b>${ro?'':`<button class="icon-btn" onclick="delMGoal('${g.id}')">🗑</button>`}</div>
    <div class="progress green" style="margin:8px 0"><i style="width:${pct}%"></i></div>
    <span class="faint" style="font-size:13px">${p}/${g.target} ${g.kind==='sessions'?'séances':'min'} ${ok?'· Atteint !':''}</span></div>`;
}

/* ============================== VUES : MANUELS ============================== */
function viewManuels(){
  const sub=route.sub||'bibliotheque';
  const nSug=rzSuggestions().length;
  const T=[['bibliotheque','📚 Mes manuels'],['seances','📅 Séances'],['suggestions','✨ Suggestions'+(nSug?' ('+nSug+')':'')],['historique','📊 Historique & objectifs'],['archives','🗄️ Archives']];
  const tabs=`<div class="tabs">${T.map(t=>`<button class="tab ${sub===t[0]?'active':''}" onclick="go('manuels','${t[0]}')">${t[1]}</button>`).join('')}</div>`;
  let body;
  if(sub==='seances')body=mnSeances();else if(sub==='suggestions')body=mnSuggestions();
  else if(sub==='historique')body=mnHistorique();else if(sub==='archives')body=mnArchives();else body=mnBibliotheque();
  return `<div class="section-title"><h2>📖 Mes manuels</h2><span class="chip" style="background:var(--primary-soft);color:var(--primary-d)">${esc(levelLbl(S.profile.level))} · ${esc(curYear().label)}</span></div>${tabs}${body}`;
}
function mnBibliotheque(){
  const all=curManuals(true),act=all.filter(m=>!m.archived),arc=all.filter(m=>m.archived);
  const card=m=>{const st=manualStats(m.id);return `<div class="fcard" style="cursor:default;border-top:5px solid ${m.color}">
    <div style="display:flex;gap:10px;align-items:center"><span style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:24px;background:${m.color}22">${esc(m.icon)}</span>
      <div style="min-width:0"><h4 style="overflow-wrap:anywhere">${esc(m.name)}</h4>${mnSubjTag(m.subjectId)}</div></div>
    <div class="excerpt" style="-webkit-line-clamp:2">⏱ ${fmtMin(st.min)} · ${st.count} séance${st.count>1?'s':''}<br>Dernière révision : ${esc(agoLabel(st.last))}</div>
    <div class="row" style="gap:6px">${m.archived?`<button class="btn sm" onclick="archiveManual('${m.id}',false)">↩ Restaurer</button>`:`<button class="btn sm" onclick="msOpen({manualId:'${m.id}'})">+ Séance</button>`}
      <button class="btn sm ghost" title="Modifier" onclick="openManual('${m.id}')">✏️</button>
      ${m.archived?'':`<button class="btn sm ghost" title="Archiver" onclick="archiveManual('${m.id}',true)">📦</button>`}
      <button class="icon-btn" title="Supprimer" onclick="delManual('${m.id}')">🗑</button></div></div>`};
  return `<div class="row" style="margin-bottom:16px"><button class="btn" onclick="openManual()">+ Ajouter un manuel</button>
    <button class="btn ghost" onclick="msOpen()">📅 Programmer une séance</button></div>
    ${act.length?`<div class="cards-grid">${act.map(card).join('')}</div>`
      :`<div class="card"><div class="empty"><div class="big">📖</div>Enregistre tes manuels papier (nom + matière) pour organiser tes révisions.<br><span class="faint" style="font-size:13px">Pas besoin de les scanner : RéviZen ne lit jamais leur contenu.</span></div></div>`}
    ${arc.length?`<h3 style="font-size:16px;margin:22px 0 10px" class="muted">📦 Manuels archivés (${arc.length})</h3><div class="cards-grid">${arc.map(card).join('')}</div>`:''}`;
}
function mnSeances(){
  const t=lISO();const cur=S.msessions.filter(s=>s.yearId===S.yearId);
  const late=cur.filter(s=>!s.done&&s.date<t).sort((a,b)=>a.date.localeCompare(b.date));
  const today=cur.filter(s=>!s.done&&s.date===t);
  const next=cur.filter(s=>!s.done&&s.date>t).sort((a,b)=>a.date.localeCompare(b.date));
  const done=cur.filter(s=>s.done).sort((a,b)=>(b.doneAt||'').localeCompare(a.doneAt||'')).slice(0,10);
  const block=(title,arr)=>arr.length?`<div class="card" style="margin-bottom:14px"><h3 style="font-size:16px;margin-bottom:10px">${title}</h3>${arr.map(s=>msItem(s)).join('')}</div>`:'';
  const any=late.length||today.length||next.length||done.length;
  return `<div class="row" style="margin-bottom:16px"><button class="btn" onclick="msOpen()">+ Programmer une séance</button></div>
    ${block('⚠️ À reporter ou terminer',late)}${block('📌 Aujourd\u2019hui',today)}${block('🗓️ À venir',next)}${block('✅ Terminées récemment',done)}
    ${any?'':'<div class="card"><div class="empty"><div class="big">📅</div>Aucune séance programmée. Choisis un manuel, une date et une durée !</div></div>'}`;
}
function mnSuggestions(){
  rzSugCache=rzSuggestions();
  const noMan=!curManuals().length;
  return `<div class="card" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
    <div style="flex:1;min-width:220px"><b>Propositions basées sur tes manuels, ton planning et tes devoirs.</b>
    <div class="muted" style="font-size:13px">Tu gardes toujours la main : accepte, modifie ou refuse. Je n\u2019invente jamais le contenu de tes manuels.</div></div>
    <button class="btn ghost" onclick="rzOpenPrefs()">🕒 Mes disponibilités</button></div>
    ${rzSugCache.length?`<div class="card">${rzSugCache.map(g=>sgCard(g)).join('')}</div>`
     :`<div class="card"><div class="empty"><div class="big">${noMan?'📖':'🌟'}</div>${noMan?'Ajoute tes manuels pour recevoir des suggestions.':'Rien à te proposer pour le moment : tu es à jour (ou ta semaine est déjà bien remplie) !'}</div></div>`}`;
}
function mnHistorique(){
  const ms=curManuals(true);
  const rows=ms.map(m=>({m,st:manualStats(m.id)}));
  /* manuels supprimés mais dont l'historique existe */
  const gone={};S.msessions.filter(s=>s.yearId===S.yearId&&s.done&&!manualById(s.manualId)).forEach(s=>{const g=gone[s.manualId]=gone[s.manualId]||{name:s.manualName||'Manuel supprimé',min:0,count:0};g.min+=sessMin(s);g.count++});
  const max=Math.max(1,...rows.map(r=>r.st.min),...Object.values(gone).map(g=>g.min));
  const recent=S.msessions.filter(s=>s.yearId===S.yearId&&s.done).sort((a,b)=>(b.doneAt||'').localeCompare(a.doneAt||'')).slice(0,15);
  const goals=S.mgoals.filter(g=>g.yearId===S.yearId);
  return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
    <div class="card"><h3 style="font-size:17px;margin-bottom:12px">⏱️ Temps passé par manuel</h3>
      ${rows.length||Object.keys(gone).length?rows.map(r=>`<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:4px"><span>${esc(r.m.icon)} ${esc(r.m.name)}${r.m.archived?' 📦':''}</span><span class="faint">${fmtMin(r.st.min)} · ${r.st.count} séance${r.st.count>1?'s':''}</span></div>
        <div class="progress"><i style="width:${Math.round(r.st.min/max*100)}%;background:linear-gradient(90deg,${r.m.color},${r.m.color}bb)"></i></div></div>`).join('')
        +Object.values(gone).map(g=>`<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>📖 ${esc(g.name)} <span class="faint">(supprimé)</span></span><span class="faint">${fmtMin(g.min)}</span></div></div>`).join('')
       :'<p class="faint">Ajoute des manuels pour suivre ton temps.</p>'}</div>
    <div class="card"><div class="section-title"><h3 style="font-size:17px">🎯 Objectifs par manuel</h3><button class="btn sm ghost" onclick="openMGoal()">+ Objectif</button></div>
      ${goals.length?goals.map(g=>mgCard(g)).join(''):'<div class="empty"><div class="big">🎯</div>Ex : « 2 h par semaine sur mon manuel de maths ».</div>'}</div></div>
    <div class="card" style="margin-top:16px"><h3 style="font-size:17px;margin-bottom:10px">🕘 Dernières séances terminées</h3>
      ${recent.length?recent.map(s=>msItem(s,{readonly:true})).join(''):'<p class="faint">Aucune séance terminée pour l\u2019instant.</p>'}</div>`;
}
function mnArchives(){
  const past=S.years.filter(y=>y.id!==S.yearId).slice().reverse();
  if(!past.length)return `<div class="card"><div class="empty"><div class="big">🗄️</div>Pas encore d\u2019année archivée. Quand tu passeras à l\u2019année suivante (Paramètres), ta bibliothèque, tes séances et tes objectifs d\u2019aujourd\u2019hui seront conservés ici.</div></div>`;
  return past.map(y=>{
    const ms=S.manuals.filter(m=>m.yearId===y.id),ss=yearSessions(y.id).filter(s=>s.done);
    const min=ss.reduce((a,s)=>a+sessMin(s),0),chs=S.archivedChapters.filter(c=>c.yearId===y.id);
    const mastered=chs.filter(c=>c.lesson==='green'||c.revised).length;
    const gl=S.mgoals.filter(g=>g.yearId===y.id);
    return `<div class="card" style="margin-bottom:16px"><div class="section-title" style="margin-bottom:8px"><h3 style="font-size:18px">🗄️ ${esc(levelLbl(y.level))} · ${esc(y.label)}</h3><span class="chip" style="background:var(--card-soft)">archivée</span></div>
      <div class="tiles" style="margin-bottom:12px"><div class="tile"><div class="k">📖 Manuels</div><div class="v">${ms.length}</div></div>
        <div class="tile"><div class="k">⏱ Temps révisé</div><div class="v" style="font-size:24px">${fmtMin(min)}</div><div class="s">${ss.length} séances</div></div>
        <div class="tile"><div class="k">✅ Chapitres</div><div class="v" style="font-size:24px">${mastered}/${chs.length}</div><div class="s">maîtrisés</div></div></div>
      ${ms.length?ms.map(m=>{const st=manualStats(m.id);return `<div class="item"><span style="font-size:20px">${esc(m.icon)}</span><div class="ttl"><b>${esc(m.name)}</b><div class="meta">${mnSubjTag(m.subjectId)}<span>⏱ ${fmtMin(st.min)} · ${st.count} séance${st.count>1?'s':''}</span></div></div></div>`}).join(''):'<p class="faint">Aucun manuel cette année-là.</p>'}
      ${gl.length?`<h4 style="margin:14px 0 8px">Objectifs</h4>${gl.map(g=>mgCard(g,true)).join('')}`:''}</div>`;
  }).join('');
}

/* ============================== SUPPORTS DES DEVOIRS / CONTRÔLES ============================== */
function supHtml(subjectId,item){
  const chs=S.chapters.filter(c=>c.subjectId===subjectId),mans=curManuals().filter(m=>m.subjectId===subjectId);
  const selC=(item&&item.chapterIds)||[],selM=(item&&item.manualIds)||[];
  return `<div id="sup-box" style="border-top:1px dashed var(--line);margin:4px 0 12px;padding-top:12px">
    <label class="fld" style="margin-bottom:8px"><span>📚 Chapitres à apprendre (optionnel)</span></label>
    <div class="row" style="gap:6px;margin:-4px 0 10px">${chs.map(c=>`<label class="chip" style="background:var(--card-soft);border:1px solid var(--line);cursor:pointer"><input type="checkbox" class="sp-ch" value="${c.id}" ${selC.includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('')||'<span class="faint" style="font-size:13px">Aucun chapitre pour cette matière.</span>'}</div>
    <label class="fld" style="margin-bottom:8px"><span>📖 Manuels à utiliser (optionnel)</span></label>
    <div class="row" style="gap:6px;margin:-4px 0 10px">${mans.map(m=>`<label class="chip" style="background:${m.color}22;color:${m.color};cursor:pointer"><input type="checkbox" class="sp-mn" value="${m.id}" ${selM.includes(m.id)?'checked':''}> ${esc(m.icon)} ${esc(m.name)}</label>`).join('')||'<span class="faint" style="font-size:13px">Aucun manuel enregistré pour cette matière.</span>'}</div>
    <label class="fld" style="margin:0"><span>📝 Annales / supports (optionnel)</span><input class="input" id="sp-ann" maxlength="200" value="${esc((item&&item.annales)||'')}" placeholder="Ex : sujet de brevet 2023, exercices p.120"></label></div>`;
}
function supRead(){
  const box=document.getElementById('sup-box');if(!box)return {};
  return {chapterIds:[...box.querySelectorAll('.sp-ch:checked')].map(i=>i.value),manualIds:[...box.querySelectorAll('.sp-mn:checked')].map(i=>i.value),annales:(document.getElementById('sp-ann')||{}).value.trim()};
}
function supRefresh(selId){
  const cur=supRead();const sid=document.getElementById(selId).value;
  document.getElementById('sup-box').outerHTML=supHtml(sid,cur);
}
function supInject(selId){
  const root=document.querySelector('#modal-root .modal');const sel=document.getElementById(selId);if(!root||!sel)return;
  root.lastElementChild.insertAdjacentHTML('beforebegin',supHtml(sel.value,null));
  sel.addEventListener('change',()=>supRefresh(selId));
}
const _openHw=openHw;openHw=function(){_openHw();supInject('hw-subj')};
const _openExam=openExam;openExam=function(){_openExam();supInject('ex-subj')};
const _addHw=addHw;addHw=function(){const sup=supRead(),n=S.homework.length;_addHw();if(S.homework.length>n){Object.assign(S.homework[S.homework.length-1],sup);save();render()}};
const _addExam=addExam;addExam=function(){const sup=supRead(),n=S.exams.length;_addExam();if(S.exams.length>n){Object.assign(S.exams[S.exams.length-1],sup);save();render()}};

function taskOf(kind,id){return (kind==='hw'?S.homework:S.exams).find(x=>x.id===id)}
function taskDate(kind,t){return kind==='hw'?t.due:t.date}
function openTask(kind,id){
  const t=taskOf(kind,id);if(!t)return;const s=subj(t.subjectId);
  const chs=(t.chapterIds||[]).map(chapById).filter(Boolean),mans=(t.manualIds||[]).map(manualById).filter(Boolean);
  const ss=S.msessions.filter(x=>x.refId===id).sort((a,b)=>a.date.localeCompare(b.date));
  const dn=ss.filter(x=>x.done),mins=dn.reduce((a,x)=>a+sessMin(x),0);
  const green=chs.filter(c=>c.lesson==='green').length;
  const others=curManuals().filter(m=>m.subjectId===t.subjectId&&!(t.manualIds||[]).includes(m.id));
  const ann=currentAnnales()[0];
  modal(`<div class="modal-head"><h3>${kind==='hw'?'📝':'🗓️'} ${esc(t.title)}</h3><button class="btn sm ghost" onclick="openTaskEdit('${kind}','${id}')">✏️ Supports</button></div>
    <div class="meta row" style="gap:8px;margin:-8px 0 14px">${mnSubjTag(t.subjectId)}<span class="muted">📅 ${esc(fmtDate(taskDate(kind,t)))}</span></div>
    <div class="tiles" style="margin-bottom:14px"><div class="tile"><div class="k">📚 Chapitres</div><div class="v" style="font-size:24px">${green}/${chs.length}</div><div class="s">maîtrisés</div></div>
      <div class="tile"><div class="k">📅 Séances</div><div class="v" style="font-size:24px">${dn.length}/${ss.length}</div><div class="s">terminées</div></div>
      <div class="tile"><div class="k">⏱ Temps</div><div class="v" style="font-size:24px">${fmtMin(mins)}</div><div class="s">révisé pour ça</div></div></div>
    <h4 style="margin:10px 0 6px">📚 Chapitres à apprendre</h4>
    ${chs.length?chs.map(c=>`<div class="item"><div class="ttl"><b>${esc(c.name)}</b></div><div class="light-group">
       ${['red','orange','green'].map(v=>`<button class="light ${v} ${c.lesson===v?'on':''}" onclick="taskLesson('${kind}','${id}','${c.id}','${v}')"></button>`).join('')}</div></div>`).join(''):'<p class="faint" style="font-size:13px">Aucun chapitre lié. Utilise « Supports » pour en ajouter.</p>'}
    <h4 style="margin:14px 0 6px">📖 Manuels à utiliser</h4>
    ${mans.length?mans.map(m=>`<div class="item"><span style="font-size:20px">${esc(m.icon)}</span><div class="ttl"><b>${esc(m.name)}</b></div>
       <button class="btn sm" onclick="taskSession('${kind}','${id}','${m.id}')">+ Séance</button></div>`).join(''):'<p class="faint" style="font-size:13px">Aucun manuel lié.</p>'}
    ${others.length?`<p class="faint" style="font-size:12.5px;margin-top:8px">💡 Dans ta bibliothèque, pour cette matière : ${others.map(m=>esc(m.icon+' '+m.name)).join(', ')} — ajoute-les via « Supports » si tu veux les utiliser.</p>`:''}
    <h4 style="margin:14px 0 6px">📝 Annales & supports</h4>
    <p style="font-size:14px">${t.annales?esc(t.annales):'<span class="faint">Rien de noté.</span>'}</p>
    ${ann?`<p class="faint" style="font-size:12.5px;margin-top:4px">💡 Besoin d\u2019annales ? <a href="${esc(ann.url)}" target="_blank" rel="noopener">${esc(ann.name)} ↗</a></p>`:''}
    <h4 style="margin:14px 0 6px">📅 Séances de révision programmées</h4>
    ${ss.length?ss.map(x=>msItem(x)).join(''):'<p class="faint" style="font-size:13px">Aucune séance liée. Programme-en avec un de tes manuels !</p>'}
    <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" onclick="closeModal()">Fermer</button></div>`,true);
}
function taskLesson(kind,id,cid,val){const c=S.chapters.find(x=>x.id===cid);if(!c)return;setLesson(cid,val);openTask(kind,id)}
function taskSession(kind,id,mid){
  const t=taskOf(kind,id);const chs=(t.chapterIds||[]).map(chapById).filter(Boolean).map(c=>c.name).join(', ');
  const d=taskDate(kind,t),today=lISO();
  msOpen({manualId:mid,refId:id,topic:chs||t.title,date:d>today?today:today});
}
function openTaskEdit(kind,id){
  const t=taskOf(kind,id);if(!t)return;
  modal(`<h3>✏️ Supports : ${esc(t.title)}</h3><div id="te-wrap">${supHtml(t.subjectId,t)}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="openTask('${kind}','${id}')">Annuler</button><button class="btn" onclick="saveTaskEdit('${kind}','${id}')">Enregistrer</button></div>`,true);
}
function saveTaskEdit(kind,id){const t=taskOf(kind,id);if(!t)return;Object.assign(t,supRead());save();render();openTask(kind,id)}
function supChip(t){
  const c=(t.chapterIds||[]).length,m=(t.manualIds||[]).length;
  return (c||m||t.annales)?`<span class="chip" style="background:var(--primary-soft);color:var(--primary-d)">${c?'📚'+c+' ':''}${m?'📖'+m+' ':''}${t.annales?'📝':''}</span>`:'';
}
const _hwItem=hwItem;
hwItem=function(h,compact){
  return _hwItem(h,compact).replace('<div class="ttl">',`<div class="ttl" style="cursor:pointer" title="Voir les chapitres, manuels et séances" onclick="openTask('hw','${h.id}')">`).replace('<span>📅 ',supChip(h)+'<span>📅 ');
};

/* ============================== ANNÉES SCOLAIRES ============================== */
function yrCard(){
  const y=curYear();
  return `<div class="card" style="margin-bottom:16px"><h3 style="font-size:17px;margin-bottom:12px">🎓 Niveau & année scolaire</h3>
    <label class="fld"><span>Niveau scolaire</span><div class="row" style="gap:8px;flex-wrap:nowrap"><select class="input" id="yr-level">${LEVELS.map(l=>`<option value="${l.id}" ${l.id===S.profile.level?'selected':''}>${esc(l.label)}</option>`).join('')}</select>
      <button class="btn sm" onclick="yrSetLevel()">Enregistrer</button></div></label>
    <p class="muted" style="font-size:13.5px;margin-bottom:12px">Année en cours : <b>${esc(y.label)}</b> · ${S.manuals.filter(m=>m.yearId===y.id).length} manuel(s) · ${S.years.length-1} année(s) archivée(s)</p>
    <div class="row"><button class="btn" onclick="yrOpenNext()">🎓 Passer à l\u2019année scolaire suivante</button>
    <button class="btn ghost" onclick="rzOpenPrefs()">🕒 Mes disponibilités & matières</button></div></div>`;
}
function yrSetLevel(){
  const l=levelById(document.getElementById('yr-level').value);if(!l)return;
  S.profile.level=l.id;S.profile.examMode=l.mode;curYear().level=l.id;save();render();toast('Niveau enregistré ✓');
}
function yrOpenNext(){
  const y=curYear(),nl=nextLevelId(S.profile.level);
  const [a,b]=y.label.split('-').map(Number);
  modal(`<h3>🎓 Passer à l\u2019année suivante</h3>
    <div class="ai-box" style="margin-bottom:14px;flex-direction:column"><b>Ce qui va se passer :</b>
      <span>• ta bibliothèque de manuels repart <b>vide</b> pour la nouvelle année ;</span>
      <span>• les manuels, séances, objectifs et chapitres de ${esc(y.label)} sont <b>conservés</b> dans « Manuels › Archives » ;</span>
      <span>• tes devoirs, fiches, flashcards et ton historique de révision ne sont <b>pas touchés</b>.</span></div>
    <div class="row"><label class="fld" style="flex:1;min-width:150px"><span>Nouveau niveau</span><select class="input" id="yn-level">${LEVELS.map(l=>`<option value="${l.id}" ${l.id===nl?'selected':''}>${esc(l.label)}</option>`).join('')}</select></label>
    <label class="fld" style="flex:1;min-width:150px"><span>Année scolaire</span><input class="input" id="yn-label" value="${(b||a+1)}-${(b||a+1)+1}" maxlength="9"></label></div>
    <label class="fld"><span>Date du prochain examen</span><input type="date" class="input" id="yn-date" value="${(b||a+1)+1}-07-01"></label>
    <label class="chip" style="cursor:pointer;background:var(--card-soft);margin-bottom:14px"><input type="checkbox" id="yn-seed" checked> Charger les matières & chapitres du nouveau niveau</label>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" onclick="yrConfirm()">Passer à l\u2019année suivante</button></div>`);
}
function yrConfirm(){
  const lvl=levelById(document.getElementById('yn-level').value),label=document.getElementById('yn-label').value.trim(),date=document.getElementById('yn-date').value;
  if(!lvl||!/^\d{4}-\d{4}$/.test(label)){toast('Vérifie l\u2019année (ex : 2027-2028)');return}
  const old=curYear();
  const ss=yearSessions(old.id).filter(s=>s.done);
  old.archived=true;old.closedAt=lISO();
  old.summary={manuals:S.manuals.filter(m=>m.yearId===old.id).length,minutes:ss.reduce((a,s)=>a+sessMin(s),0),sessions:ss.length,
    chaptersMastered:S.chapters.filter(c=>c.lesson==='green'||c.revised).length,chaptersTotal:S.chapters.length};
  S.chapters.forEach(c=>S.archivedChapters.push(Object.assign({},c,{yearId:old.id})));   /* copie conservée */
  S.chapters=[];
  const ny={id:uid(),label,level:lvl.id,startedAt:lISO(),archived:false};
  S.years.push(ny);S.yearId=ny.id;
  S.profile.level=lvl.id;S.profile.examMode=lvl.mode;if(date)S.profile.examDate=date;
  S.sugDismissed={};
  if(document.getElementById('yn-seed').checked){
    seedForMode().forEach(t=>{
      let s=S.subjects.find(x=>x.name.toLowerCase()===t.name.toLowerCase());
      if(!s){s={id:uid(),name:t.name,emoji:t.emoji,color:t.color};S.subjects.push(s)}
      t.chaps.forEach(c=>S.chapters.push({id:uid(),subjectId:s.id,name:c,revised:false,lesson:null}));
    });
  }
  save();closeModal();route={view:'manuels',sub:'bibliotheque'};location.hash='manuels/bibliotheque';render();confetti();
  toast('Nouvelle année '+label+' ! Ajoute tes nouveaux manuels 📖');
}

/* ============================== INTÉGRATION AUX VUES EXISTANTES ============================== */
/* modes supplémentaires (collège / études sup) */
const _examLabel=examLabel;examLabel=function(){return ({college:'Année de collège',sup:'Études supérieures'})[S.profile.examMode]||_examLabel()};
const _levelLabel=levelLabel;levelLabel=function(){return ({college:'collège',sup:'études supérieures'})[S.profile.examMode]||_levelLabel()};
const _seedForMode=seedForMode;seedForMode=function(){return (S.profile.examMode==='college'||S.profile.examMode==='sup')?[]:_seedForMode()};
const _saveProfile=saveProfile;saveProfile=function(){_saveProfile();const m=S.profile.examMode;const l=levelById(S.profile.level);
  if(!l||l.mode!==m){S.profile.level=levelForMode(m);curYear().level=S.profile.level;save();render();}};

const _render=render;render=function(){rzNormalize();_render()};
const _renderSidebar=renderSidebar;
renderSidebar=function(){
  _renderSidebar();
  const f=document.querySelector('.side-foot');if(!f)return;
  const who=rz.user?`<div class="mini-stat" style="margin-bottom:8px"><span>👤 ${esc(rz.pseudo)}</span></div><div class="faint" id="rz-sync" style="font-size:12px;margin-bottom:8px">${rzStatusHtml()}</div>`:'';
  f.insertAdjacentHTML('afterbegin',who);
};
const _viewOnboard=viewOnboard;
viewOnboard=function(){return _viewOnboard().replace('id="ob-name" placeholder="Ton prénom"','id="ob-name" placeholder="Ton prénom" value="'+esc(S.profile.name||rz.pseudo||'')+'"')};

/* Tableau de bord : séances du jour + suggestions */
const _viewDashboard=viewDashboard;
viewDashboard=function(){
  let html=_viewDashboard();
  const t=lISO();
  const todo=S.msessions.filter(s=>s.yearId===S.yearId&&!s.done&&s.date<=t).sort((a,b)=>a.date.localeCompare(b.date));
  const doneToday=S.msessions.filter(s=>s.yearId===S.yearId&&s.done&&s.doneAt===t);
  rzSugCache=rzSuggestions();
  const hasMan=curManuals().length>0;
  const card1=`<div class="card"><div class="section-title"><h2 style="font-size:18px">📖 Aujourd\u2019hui avec mes manuels</h2>
      <button class="btn sm ghost" onclick="${hasMan?'msOpen()':'go(\'manuels\',\'bibliotheque\')'}">${hasMan?'+ Séance':'+ Manuel'}</button></div>
    ${todo.length||doneToday.length?todo.concat(doneToday).map(s=>msItem(s)).join(''):`<div class="empty"><div class="big">📖</div>${hasMan?'Aucune séance prévue aujourd\u2019hui.':'Enregistre tes manuels pour planifier tes révisions.'}</div>`}</div>`;
  const card2=rzSugCache.length?`<div class="card"><div class="section-title"><h2 style="font-size:18px">✨ Suggestions pour toi</h2>
      <button class="btn sm ghost" onclick="go('manuels','suggestions')">Tout voir (${rzSugCache.length})</button></div>${rzSugCache.slice(0,2).map(g=>sgCard(g,true)).join('')}</div>`:'';
  /* contrôles cliquables */
  S.exams.filter(e=>daysBetween(e.date)>=0).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3).forEach(e=>{
    html=html.replace('<div class="item"><div class="ttl"><b>'+esc(e.title)+'</b>',`<div class="item"><div class="ttl" style="cursor:pointer" title="Voir les chapitres, manuels et séances" onclick="openTask('ex','${e.id}')"><b>${esc(e.title)}</b> ${supChip(e)}`);
  });
  return html.replace(/<\/div>\s*$/,card1+card2+'</div>');
};

/* Planning : semaine réelle avec séances manuels */
let rzWeekOff=0;
function rzWeek(n){rzWeekOff=n===0?0:rzWeekOff+n;render()}
const _viewPlanning=viewPlanning;
viewPlanning=function(){
  const base=weekStartISO(addDaysISO(lISO(),rzWeekOff*7));const t=lISO();
  let cols='';
  for(let i=0;i<7;i++){
    const d=addDaysISO(base,i);
    const ss=S.msessions.filter(s=>s.yearId===S.yearId&&s.date===d).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
    const ex=S.exams.filter(e=>e.date===d);
    cols+=`<div class="day-col ${d===t?'today':''}"><h4>${DAYS[i]} ${parseD(d).getDate()}</h4>
      ${ex.map(e=>`<div class="sess" style="background:var(--amber)">🗓️ ${esc(e.title)}</div>`).join('')}
      ${ss.map(s=>`<div class="sess" style="background:${msColor(s)};cursor:pointer;${s.done?'opacity:.55;text-decoration:line-through':''}" onclick="msToggle('${s.id}')" title="Clique pour ${s.done?'rouvrir':'terminer'}">
        <small>${s.time?esc(s.time)+' · ':''}${sessMin(s)} min</small><br>${esc(msIcon(s))} ${esc(msName(s))}${s.topic?`<br><small>${esc(s.topic)}</small>`:''}</div>`).join('')}
      <button class="btn sm ghost" style="width:100%;justify-content:center;font-size:12px" onclick="msOpen({date:'${d}'})">+ Manuel</button></div>`;
  }
  const lbl=`${fmtShort(base)} → ${fmtShort(addDaysISO(base,6))}`;
  return _viewPlanning()+`<div class="card" style="margin-top:16px"><div class="section-title"><h3 style="font-size:17px">📖 Mes séances avec manuels</h3>
    <div class="row" style="gap:6px"><button class="btn sm ghost" onclick="rzWeek(-1)">←</button><button class="btn sm ghost" onclick="rzWeek(0)">${esc(lbl)}</button><button class="btn sm ghost" onclick="rzWeek(1)">→</button></div></div>
    <div class="planner">${cols}</div></div>`;
};

/* Progression : temps par manuel */
const _viewProgression=viewProgression;
viewProgression=function(){
  const rows=curManuals(true).map(m=>({m,st:manualStats(m.id)})).filter(r=>r.st.min).sort((a,b)=>b.st.min-a.st.min).slice(0,6);
  const max=Math.max(1,...rows.map(r=>r.st.min));
  return _viewProgression()+`<div class="card" style="margin-top:16px"><div class="section-title"><h3 style="font-size:17px">📖 Temps de révision par manuel</h3><button class="btn sm ghost" onclick="go('manuels','historique')">Détails</button></div>
    ${rows.length?rows.map(r=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:4px"><span>${esc(r.m.icon)} ${esc(r.m.name)}</span><span class="faint">${fmtMin(r.st.min)}</span></div><div class="progress"><i style="width:${Math.round(r.st.min/max*100)}%;background:linear-gradient(90deg,${r.m.color},${r.m.color}bb)"></i></div></div>`).join(''):'<p class="faint">Termine une séance avec un manuel pour voir apparaître ton temps ici.</p>'}</div>`;
};

/* Paramètres : compte, niveau/année, préférences */
const _viewParametres=viewParametres;
viewParametres=function(){
  let html=_viewParametres();
  html=html.replace('<div class="card" style="margin-bottom:16px">',rzAccountCard()+'<div class="card" style="margin-bottom:16px">');
  const re=/<div class="card">(\s*)<h3 style="font-size:17px;margin-bottom:12px">💾/;
  html=re.test(html)?html.replace(re,m=>yrCard()+m):html+yrCard();
  if(rz.user)html=html.replace('Tes données sont enregistrées dans ce navigateur, sur cet appareil. Sauvegarde-les pour ne rien perdre.','Tes données sont enregistrées dans ton compte en ligne et synchronisées sur tous tes appareils. Tu peux aussi en faire une sauvegarde.');
  return html;
};
const _resetAll=resetAll;resetAll=function(){
  if(rz.user&&!confirmBox('⚠️ Ceci efface TOUTES tes données, y compris dans ton compte en ligne et sur tous tes appareils. Continuer ?'))return;
  _resetAll();
};
const _doImport=doImport;doImport=function(){_doImport();rzNormalize();save();render()};

/* ============================== DÉMARRAGE ============================== */
document.addEventListener('DOMContentLoaded',()=>{RZ_BOOT()});
