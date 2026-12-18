window.confirm=()=>true;(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));await s(300);
document.getElementById('ob-name').value='Léa';finishOnboard();
openManual();document.getElementById('mn-name').value='Sesamath Maths 3e';saveManual('');
S.manuals[0].createdAt=Date.now()-6*864e5;S.exams.push({id:'e',title:'Contrôle fonctions',subjectId:S.manuals[0].subjectId,date:addDaysISO(lISO(),4)});
msOpen({manualId:S.manuals[0].id,date:lISO()});msSave('','','');
go('dashboard');})();
