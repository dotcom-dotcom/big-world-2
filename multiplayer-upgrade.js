/* Multiplayer update v2: subject queues, existing classes, 1v1/2v2/FFA and class skills. */
(function(){
'use strict';
if(typeof PARTY==='undefined'||typeof CL==='undefined'||typeof SJ==='undefined')return;
const classId=()=>Math.max(0,Math.min(CL.length-1,Number(S.cls)||0));
const className=()=>CL[classId()][0];
const ensureSkillData=()=>{S.csm=S.csm||{};S.csk=S.csk||{};};
const skillDefs=c=>[
 {name:'Bản lĩnh '+CL[c][0],desc:'Cộng 2 điểm mỗi câu trả lời đúng trong phòng online.',cost:180,need:3},
 {name:'Tuyệt kỹ '+CL[c][0],desc:'Cộng thêm 4 điểm mỗi câu đúng trong phòng online.',cost:420,need:8}
];
const skillLevel=c=>{ensureSkillData();return Math.max(0,Math.min(2,Number(S.csk[c])||0))};
function skillPanel(){
 ensureSkillData();const c=classId(),wins=Number(S.csm[c])||0,l=skillLevel(c),d=skillDefs(c);
 return '<div class="c"><h3>✨ Kỹ năng riêng · '+pEsc(className())+'</h3><p class="mu">Thông thạo class: '+wins+' trận thắng. Kỹ năng áp dụng trong phòng online khi dùng class này.</p>'+
 d.map((x,i)=>'<div class="row"><span><b>'+x.name+'</b> '+(l>i?'· <span style="color:var(--ac)">Đã mở</span>':'· 🔒')+'<br><small>'+x.desc+'</small><br><small class="mu">'+(l>i?'Đã sở hữu': 'Mở khi thắng '+x.need+' trận bằng class này hoặc mua '+x.cost+' vàng')+'</small></span>'+
 (l>i?'<b>✔</b>':i>l?'<button disabled> Cần kỹ năng trước </button>':'<button class="b" '+(S.gold>=x.cost?'':'disabled')+' onclick="buyPartySkill()">Mua '+x.cost+' 🪙</button>')+'</div>').join('')+'</div>';
}
window.buyPartySkill=function(){
 ensureSkillData();const c=classId(),l=skillLevel(c),d=skillDefs(c)[l];
 if(!d||S.gold<d.cost)return;
 S.gold-=d.cost;S.csk[c]=l+1;save();shop();
};
const oldShop=shop;
shop=function(){oldShop();app.insertAdjacentHTML('beforeend',skillPanel())};
const oldPartyEnter=partyEnter;
partyEnter=async function(code,host){
 let room=null,un=null,unP=null;
 try{
  if(PARTY)await partyLeave(true);
  mmStop(true);room=await ON.room.join('p-'+code);
  PARTY={code,room,host,mode:'ffa',subject:'all',state:'lobby',qs:[],i:0,score:0,answers:[],done:false,timer:null,un:null,unP:null};
  un=room.on('party',function(msg){if(!PARTY||msg.isMe)return;const d=msg.data||{};if(d.type==='start'&&PARTY.state==='lobby')partyStart(d.seed,d.mode,d.subject,d.settings)});
  unP=room.onPeers(function(){if(!PARTY)return;if(PARTY.state==='lobby')partyLobbyDraw();else if(PARTY.state==='play')partyProgress()});
  PARTY.un=un;PARTY.unP=unP;
  await room.presence({party:1,partyHost:host?1:0,partyNick:String(S.nm||'Người chơi').slice(0,16),partyAv:S.av||'🧙',partyScore:0,partyI:0,partyDone:0,partyCls:classId()});
  if(PARTY)partyLobbyDraw();
 }catch(e){try{if(un)un();if(unP)unP();if(room)await room.leave()}catch(_){}PARTY=null;app.innerHTML=H()+'<div class=c><h2>Không vào được phòng</h2><p>'+pEsc((e&&e.message)||'Không rõ nguyên nhân. Kiểm tra kết nối rồi thử lại.')+'</p><button onclick="partyMenu()">Quay lại</button></div>'}
};
partyLobbyDraw=function(){
 if(!PARTY||PARTY.state!=='lobby')return;
 const ps=partyMembers(),subject=PARTY.subject==null?'all':PARTY.subject,mode=PARTY.mode||'ffa';
 let html=H()+'<button class=l onclick="partyLeave()">← Rời phòng</button><div class=c><h2>🏠 Phòng '+pEsc(PARTY.code)+'</h2><p>Gửi mã này cho bạn bè:</p><p style="font-size:1.7rem;letter-spacing:4px"><b>'+pEsc(PARTY.code)+'</b> <button onclick="navigator.clipboard&&navigator.clipboard.writeText(\''+PARTY.code+'\')">Sao chép</button></p><p><b>'+ps.length+'/6 người chơi</b></p>';
 ps.forEach(p=>{const ci=Math.max(0,Math.min(CL.length-1,Number(p.presence.partyCls)||0));html+='<div class=row><span>'+pEsc(p.presence.partyAv||'🧙')+' <b>'+pEsc(p.presence.partyNick||'Người chơi')+'</b> · '+pEsc(CL[ci][0])+' '+(p.presence.partyHost?'👑 Chủ phòng':'')+'</span><small>'+((Number(p.presence.partyScore)||0)+' điểm')+'</small></div>'});
 if(PARTY.host){
  html+='<div class=row><span><b>🎮 Chế độ</b><br><small>1v1 cần 2 người · 2v2 cần đúng 4 · Tự do 2–6</small></span><select id="pmode" onchange="PARTY.mode=this.value;partyLobbyDraw()"><option value="duel">⚔️ 1v1</option><option value="teams">🛡️ 2v2</option><option value="ffa">🔥 Tự do (2–6)</option></select></div>';
  html+='<div class=row><span><b>📚 Môn học</b><br><small>Cùng một bộ câu hỏi cho cả phòng</small></span><select id="psub" onchange="PARTY.subject=this.value===\'all\'?\'all\':Number(this.value);partyLobbyDraw()"><option value="all">🎲 Tất cả môn</option>'+SJ.map((s,i)=>'<option value="'+i+'">'+pEsc(s[1]+' '+s[0])+'</option>').join('')+'</select></div>';
  html+='<p class=mu>Class đang dùng: <b>'+pEsc(className())+'</b>. Muốn đổi class, rời phòng và chọn lại trong mục Nhân vật.</p><button class=b onclick="partyLaunch()">🚀 Bắt đầu</button>';
 }else html+='<p class=mu>Đang chờ chủ phòng bắt đầu…</p>';
 html+='</div>'+skillPanel();app.innerHTML=html;
 const ms=document.querySelector('#pmode'),ss=document.querySelector('#psub');if(ms)ms.value=mode;if(ss)ss.value=String(subject);
};
partyLaunch=async function(){
 if(!PARTY||!PARTY.host||PARTY.state!=='lobby')return;
 const n=partyMembers().length,m=PARTY.mode||'ffa';
 if(m==='duel'&&n!==2)return alert('Chế độ 1v1 cần đúng 2 người trong phòng.');
 if(m==='teams'&&n!==4)return alert('Chế độ 2v2 cần đúng 4 người trong phòng.');
 if(m==='ffa'&&(n<2||n>6))return alert('Chế độ tự do cần từ 2 đến 6 người.');
 const seed=Math.floor(Math.random()*2000000000)+1,sub=PARTY.subject==null?'all':PARTY.subject;
 try{await PARTY.room.emit('party',{type:'start',seed,mode:m,subject:sub});partyStart(seed,m,sub)}
 catch(e){alert('Không gửi được lệnh bắt đầu. Hãy thử lại.')}
};
partyQuestions=function(seed,subject){
 let x=seed>>>0;function rnd(){x=(x*1664525+1013904223)>>>0;return x/4294967296}
 let pool=Q.filter(q=>q&&['c','f'].includes(kd(q))&&(subject==='all'||q[0]===Number(subject)));
 const out=[];while(out.length<((PARTY&&PARTY.settings&&PARTY.settings.count)||10)&&pool.length){const j=Math.floor(rnd()*pool.length);out.push(pool[j]);pool.splice(j,1)}
 return out;
};
partyStart=function(seed,mode,subject,settings){
 if(settings&&typeof settings==='object')PARTY.settings={count:Math.max(5,Math.min(30,+settings.count||10)),seconds:Math.max(10,Math.min(90,+settings.seconds||20))};
 if(!PARTY||PARTY.state!=='lobby')return;
 PARTY.mode=mode||'ffa';PARTY.subject=subject==null?'all':subject;PARTY.qs=partyQuestions(seed,PARTY.subject);
 if(PARTY.qs.length<((PARTY.settings&&PARTY.settings.count)||10)){alert('Môn này chưa đủ số câu đã chọn. Hãy chọn môn khác hoặc giảm số câu.');partyLobbyDraw();return}
 PARTY.i=0;PARTY.score=0;PARTY.answers=[];PARTY.done=false;PARTY.state='play';
 PARTY.room.presence({partyScore:0,partyI:0,partyDone:0,partyMode:PARTY.mode,partyCls:classId()}).catch(function(){});
 partyQuestion();
};
partyQuestion=function(){
 if(!PARTY||PARTY.state!=='play')return;
 const q=PARTY.qs[PARTY.i],kind=kd(q),limit=(PARTY.settings&&PARTY.settings.seconds)||(kind==='f'?25:20),lv=skillLevel(classId()),bonus=lv===2?6:lv===1?2:0;
 PARTY.qStart=Date.now();PARTY.qLimit=limit;PARTY.skillBonus=bonus;
 let answerHtml='';
 if(kind==='c')answerHtml=q[3].map((v,i)=>'<button class=o onclick="partyAnswer('+i+')">'+pEsc(v)+'</button>').join('');
 else answerHtml='<input id=panswer autocomplete=off placeholder="Nhập đáp án" onkeydown="if(event.key===\'Enter\')partyAnswerInputGo()"><button class=b onclick="partyAnswerInputGo()">Trả lời</button>';
 const labels={duel:'⚔️ 1v1',teams:'🛡️ 2v2',ffa:'🔥 Tự do',sprint:'⚡ Tốc Chiến',marathon:'🏃 Marathon',focus:'🧩 Thử Thách'};
 app.innerHTML=H()+'<div class=c><div class=row><b>'+labels[PARTY.mode]+'</b><span>Câu '+(PARTY.i+1)+'/'+PARTY.qs.length+' · <span id=ptimer>'+limit+'</span>s</span></div><p class=mu>'+pEsc(className())+' · '+(bonus?'✨ Kỹ năng class +'+bonus+' điểm/câu đúng':'Chưa có kỹ năng class')+'</p><p class=mu id=pprogress></p><small>'+pEsc(SJ[q[0]][0])+' · '+['Dễ','Vừa','Khó'][q[1]-1]+'</small><div class=q>'+pEsc(q[2])+'</div>'+answerHtml+'<p><button onclick="partyLeave()">Rời phòng</button></p></div>';
 const inp=document.querySelector('#panswer');if(inp)inp.focus();clearInterval(PARTY.timer);
 PARTY.timer=setInterval(function(){if(!PARTY||PARTY.state!=='play')return;const left=limit-(Date.now()-PARTY.qStart)/1000,e=document.querySelector('#ptimer');if(e)e.textContent=Math.max(0,Math.ceil(left));if(left<=0)partyAnswer(null)},200);
 partyProgress();
};
partyAnswer=function(v){
 if(!PARTY||PARTY.state!=='play')return;
 clearInterval(PARTY.timer);const q=PARTY.qs[PARTY.i],kind=kd(q),left=Math.max(0,PARTY.qLimit-(Date.now()-PARTY.qStart)/1000);
 const ok=v!==null&&(kind==='c'?v===q[4]:fz(v,q[4])>=1),points=ok?10+(PARTY.speed!=null?PARTY.speed:Math.ceil(10*Math.min(1,left/PARTY.qLimit)))+(PARTY.skillBonus||0):0;PARTY.speed=null;
 PARTY.score+=points;PARTY.answers.push({ok,value:v===null?'Hết giờ':kind==='c'?q[3][v]:String(v)});PARTY.i++;
 PARTY.room.presence({partyScore:PARTY.score,partyI:PARTY.i,partyDone:PARTY.i>=(PARTY.qs&&PARTY.qs.length||10)?1:0}).catch(function(){});
 if(PARTY.i<(PARTY.qs&&PARTY.qs.length||10))partyQuestion();else partyFinish();
};
function teamOf(p){
 const ps=partyMembers().slice().sort((a,b)=>String(a.peer).localeCompare(String(b.peer)));
 return ps.findIndex(x=>x.peer===p.peer)%2;
}
partyProgress=function(){
 if(!PARTY)return;const e=document.querySelector('#pprogress');if(!e)return;
 const ps=partyMembers();
 if(PARTY.mode==='teams'){
  const totals=[0,0];ps.forEach(p=>totals[teamOf(p)]+=Number(p.presence.partyScore)||0);
  e.textContent='Đội A: '+totals[0]+' điểm · Đội B: '+totals[1]+' điểm · '+ps.map(p=>(p.presence.partyNick||'Người chơi')+' '+(p.presence.partyI||0)+'/'+((PARTY.settings&&PARTY.settings.count)||10)).join(' · ');
 }else e.textContent=ps.map(p=>(p.presence.partyNick||'Người chơi')+': '+(p.presence.partyScore||0)+' điểm ('+(p.presence.partyI||0)+'/'+((PARTY.settings&&PARTY.settings.count)||10)+')').join(' · ');
};
partyFinish=function(){
 if(!PARTY)return;clearInterval(PARTY.timer);PARTY.state='result';PARTY.done=true;
 PARTY.room.presence({partyScore:PARTY.score,partyI:(PARTY.qs&&PARTY.qs.length||10),partyDone:1}).catch(function(){});
 const members=partyMembers().slice().sort((a,b)=>(Number(b.presence.partyScore)||0)-(Number(a.presence.partyScore)||0));
 const me=members.find(p=>p.isMe||p.by===ON.uid),myTeam=me?teamOf(me):0;
 const teams=[0,1].map(t=>members.filter(p=>teamOf(p)===t).reduce((n,p)=>n+(Number(p.presence.partyScore)||0),0));
 let won=false,tied=false,summary='';
 if(PARTY.mode==='duel'){const other=members.find(p=>!(p.isMe||p.by===ON.uid));const op=Number(other&&other.presence.partyScore)||0;won=PARTY.score>op;tied=PARTY.score===op;summary='Đối thủ: '+op+' điểm.'}
 else if(PARTY.mode==='teams'){const a=teams[myTeam],b=teams[1-myTeam];won=a>b;tied=a===b;summary='Đội của bạn: '+a+' · Đội đối thủ: '+b+' điểm.'}
 else {const top=Number(members[0]&&members[0].presence.partyScore)||0;won=PARTY.score===top&&members.filter(p=>(Number(p.presence.partyScore)||0)===top).length===1;tied=!won&&PARTY.score===top;summary='Người có điểm cao nhất: '+top+' điểm.'}
 ensureSkillData();const c=classId();let unlock='';
 if(won){S.csm[c]=(Number(S.csm[c])||0)+1;const before=skillLevel(c),wins=Number(S.csm[c])||0,defs=skillDefs(c);let next=before;
 if(wins>=defs[1].need)next=2;else if(wins>=defs[0].need)next=Math.max(next,1);
 if(next>before){S.csk[c]=next;unlock='<p class=fb>🔓 Mở khóa: '+defs[next-1].name+'!</p>'}
 save();
 }
 let html=H()+'<div class=c><h2>'+(won?'🏆 Chiến thắng':tied?'🤝 Hòa':'🏁 Hoàn thành trận')+'</h2><p>Điểm của bạn: <b>'+PARTY.score+'</b>. '+summary+'</p><p class=mu>'+pEsc(className())+' · Thông thạo class: '+(S.csm[c]||0)+' trận thắng · Kỹ năng cấp '+skillLevel(c)+'/2</p>'+unlock+'<h3>'+(PARTY.mode==='teams'?'Điểm hai đội':'Bảng điểm phòng')+'</h3>';
 if(PARTY.mode==='teams')html+='<div class=row><b>Đội A</b><b>'+teams[0]+' điểm</b></div><div class=row><b>Đội B</b><b>'+teams[1]+' điểm</b></div>';
 members.forEach((p,i)=>{html+='<div class=row><b>'+(i+1)+'. '+pEsc(p.presence.partyAv||'🧙')+' '+pEsc(p.presence.partyNick||'Người chơi')+' · '+pEsc(CL[Math.max(0,Math.min(CL.length-1,Number(p.presence.partyCls)||0))][0])+'</b><span>'+(p.presence.partyScore||0)+' điểm</span></div>'});
 html+='<button class=b onclick="partyLobbyAgain()">Về phòng</button><button onclick="partyLeave()">Rời phòng</button></div>';app.innerHTML=html;
};
const oldLobbyAgain=partyLobbyAgain;
partyLobbyAgain=function(){if(!PARTY)return;clearInterval(PARTY.timer);PARTY.state='lobby';PARTY.i=0;PARTY.score=0;PARTY.answers=[];PARTY.done=false;PARTY.room.presence({partyScore:0,partyI:0,partyDone:0,partyCls:classId()}).catch(function(){});partyLobbyDraw()};
const oldHome=home;
home=function(){oldHome();try{const n=app.querySelector('.top');if(n)n.insertAdjacentHTML('afterend','<div><button class=b onclick="partyMenu()">🌐 Phòng online · '+pEsc(className())+'</button></div>')}catch(e){}};
/* Character looks: selectable avatars, gold-purchased skins and animated party cards. */
const LOOK=[
 {id:'base',name:'Mạo hiểm giả',price:0,bg:'linear-gradient(145deg,#263b5b,#16243b)',bd:'#8aa4c8'},
 {id:'flame',name:'Hỏa diệm',price:180,bg:'linear-gradient(145deg,#7b2d22,#2d1424)',bd:'#ff9166'},
 {id:'ocean',name:'Hải lưu',price:220,bg:'linear-gradient(145deg,#145b78,#102c4c)',bd:'#64d7ed'},
 {id:'forest',name:'Lục bảo',price:260,bg:'linear-gradient(145deg,#24583d,#142b32)',bd:'#76d69b'},
 {id:'royal',name:'Hoàng kim',price:420,bg:'linear-gradient(145deg,#82601d,#392744)',bd:'#ffd66b'}
];
const look=id=>LOOK.find(x=>x.id===id)||LOOK[0],lookId=()=>look(S.skin).id;
const owned=id=>id==='base'||(Array.isArray(S.skins)&&S.skins.includes(id));
const lookStyle=id=>'background:'+look(id).bg+';border:2px solid '+look(id).bd+';box-shadow:0 0 16px '+look(id).bd+'66';
window.look=look;window.lookStyle=lookStyle;window.lookId=lookId;window.owned=owned; /* bục vinh danh ở khối khác cần dùng */
window.lookScr=function(){
 S.skins=Array.isArray(S.skins)?S.skins:['base'];
 const avs=AV.map((a,i)=>'<button class="look-pick '+(S.av===a?'chosen':'')+'" onclick="pickLookAvatar('+i+')"><span>'+a+'</span><small>'+(S.av===a?'Đang dùng':'Chọn avatar')+'</small></button>').join('');
 const skins=LOOK.map(x=>'<div class="look-skin" style="'+lookStyle(x.id)+'"><b>'+x.name+'</b><small>'+(['Trang phục phiêu lưu cổ điển.','Áo choàng đỏ cam rực lửa.','Giáp xanh biển ánh bạc.','Trang phục hộ vệ rừng sâu.','Bộ quý tộc ánh vàng.'][LOOK.indexOf(x)])+'</small><button class="b" onclick="'+(owned(x.id)?'equipLookSkin(\''+x.id+'\')':'buyLookSkin(\''+x.id+'\')')+'">'+(lookId()===x.id?'✓ Đang mặc':owned(x.id)?'Mặc trang phục':x.price+' 🪙')+'</button></div>').join('');
 app.innerHTML=H()+'<button class=l onclick="home()">← Menu</button><div class=c><h2>🎭 Ngoại hình nhân vật</h2><p class=mu>Avatar và skin sẽ xuất hiện trong phòng online, đội hình và bảng kết quả.</p><div class=look-preview><div class=look-avatar style="'+lookStyle(lookId())+'"><span>'+pEsc(S.av||'🧙')+'</span><b>'+pEsc(S.nm||'Người chơi')+'</b><small>'+pEsc(className())+' · Lv '+S.lv+'</small></div></div><h3>Avatar</h3><div class=look-grid>'+avs+'</div><h3>Trang phục</h3><div class=look-skins>'+skins+'</div><p class=mu>Vàng: '+S.gold+' 🪙</p></div>';
};
window.pickLookAvatar=function(i){if(!Number.isInteger(i)||!AV[i])return;S.av=AV[i];save();lookScr()};
window.buyLookSkin=function(id){const x=look(id);if(id==='base'||owned(id)||S.gold<x.price)return alert('Không đủ vàng hoặc skin đã sở hữu.');S.gold-=x.price;S.skins=Array.isArray(S.skins)?S.skins:[];S.skins.push(id);S.skin=id;save();lookScr()};
window.equipLookSkin=function(id){if(!owned(id))return;S.skin=id;save();lookScr()};
const cosmeticCss=document.createElement('style');
cosmeticCss.textContent=`
.look-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;margin:10px 0 20px}
.look-pick{display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px;background:var(--pn);color:var(--ink);border:1px solid var(--ln);border-radius:13px}
.look-pick span{font-size:2rem}.look-pick.chosen{outline:3px solid var(--gd);transform:translateY(-2px)}
.look-skins{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px}
.look-skin{display:flex;flex-direction:column;gap:8px;border-radius:15px;padding:12px;color:white;min-height:120px}
.look-skin small{color:#f2f4ff}.look-preview{display:flex;justify-content:center;padding:15px}
.look-avatar{width:130px;min-height:125px;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;color:white;padding:9px;animation:lookFloat 2.5s ease-in-out infinite}
.look-avatar span{font-size:2.8rem;filter:drop-shadow(0 4px 5px #0008)}
.party-roster{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:14px 0}
.party-player{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:145px;border-radius:17px;padding:12px;color:white;animation:partyEnter .45s both;overflow:hidden}
.party-player:after{content:'';position:absolute;inset:-60% auto -60% -80%;width:55%;transform:rotate(25deg);background:linear-gradient(90deg,transparent,#ffffff30,transparent);animation:partyShine 3.5s ease-in-out infinite}
.party-player .pav{font-size:2.6rem;filter:drop-shadow(0 4px 5px #0008);animation:lookFloat 2.3s ease-in-out infinite}
.party-player b,.party-player small,.party-player .pstat{position:relative;z-index:1;text-align:center}
.party-player .pstat{font-size:.8rem;opacity:.9}
.party-team{border:1px solid var(--ln);border-radius:18px;padding:12px;margin:12px 0;background:var(--pn);animation:partyEnter .45s both}
.party-team h3{margin:0 0 8px}.party-team-a{border-color:#4c9fe8}.party-team-b{border-color:#d58b4e}
.party-team-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.party-empty{border:1px dashed var(--ln);border-radius:14px;min-height:126px;display:grid;place-items:center;color:var(--mu);text-align:center}
.arena-question{animation:questionIn .4s ease-out both}.arena-mini{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}
.arena-mini span{border:1px solid var(--ln);border-radius:9px;padding:3px 7px;background:var(--tb);font-size:.8rem}
@keyframes partyEnter{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
@keyframes partyShine{0%,65%{left:-80%}100%{left:150%}}
@keyframes lookFloat{50%{transform:translateY(-5px)}}
@keyframes questionIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.party-player,.look-avatar,.arena-question,.party-team{animation:none!important}}
`;
document.head.appendChild(cosmeticCss);
const _homeLook=home;
home=function(){_homeLook();try{const n=app.querySelector('.top');if(n)n.insertAdjacentHTML('afterend','<div class=c style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div style="'+lookStyle(lookId())+';border-radius:13px;padding:6px 12px;font-size:1.8rem">'+pEsc(S.av||'🧙')+'</div><span><b>'+pEsc(S.nm||'Người chơi')+'</b><br><small class=mu>'+pEsc(look(lookId()).name)+' · '+pEsc(className())+'</small></span><button class=b onclick="lookScr()">🎭 Avatar & Skin</button></div>')}catch(e){}};
const _charLook=char;
char=function(){_charLook();try{app.insertAdjacentHTML('afterbegin','<button class=b onclick="lookScr()">🎭 Đổi avatar & trang phục</button>')}catch(e){}};
const _shopLook=shop;
shop=function(){_shopLook();try{app.insertAdjacentHTML('beforeend','<div class=c><h3>🎭 Quầy trang phục</h3><p class=mu>Mở bộ sưu tập avatar và skin nhân vật.</p><button class=b onclick="lookScr()">Mở tủ trang phục</button></div>')}catch(e){}};
const _enterLook=partyEnter;
partyEnter=async function(code,host){await _enterLook(code,host);if(PARTY)try{await PARTY.room.presence({partyAvatar:S.av||'🧙',partySkin:lookId(),partyCls:classId()})}catch(e){}};
partyLobbyDraw=function(){
 if(!PARTY||PARTY.state!=='lobby')return;
 const ps=partyMembers().slice().sort((a,b)=>String(a.peer).localeCompare(String(b.peer))),mode=PARTY.mode||'ffa',subject=PARTY.subject==null?'all':PARTY.subject;
 const tile=(p,i)=>{const pr=p.presence||{},sid=look(pr.partySkin).id,me=p.isMe||p.by===ON.uid;
 return '<div class=party-player style="'+lookStyle(sid)+';animation-delay:'+(i*.07)+'s"><span class=pav>'+pEsc(pr.partyAvatar||pr.partyAv||'🧙')+'</span><b>'+pEsc(pr.partyNick||'Người chơi')+(me?' · Bạn':'')+'</b><small>'+pEsc(CL[Math.max(0,Math.min(CL.length-1,Number(pr.partyCls)||0))][0])+(pr.partyHost?' · 👑 Chủ phòng':'')+'</small><span class=pstat>'+(Number(pr.partyScore)||0)+' điểm · '+(Number(pr.partyI)||0)+'/10 câu</span></div>'};
 let html=H()+'<button class=l onclick="partyLeave()">← Rời phòng</button><div class=c><h2>🏠 Phòng '+pEsc(PARTY.code)+'</h2><p>Mã phòng mời bạn bè:</p><p style="font-size:1.7rem;letter-spacing:4px"><b>'+pEsc(PARTY.code)+'</b> <button onclick="navigator.clipboard&&navigator.clipboard.writeText(\''+PARTY.code+'\')">Sao chép</button></p><p><b>'+ps.length+'/6 người chơi</b></p>';
 if(mode==='teams'){for(let t=0;t<2;t++){const team=ps.filter((p,i)=>i%2===t);html+='<div class="party-team party-team-'+(t?'b':'a')+'"><h3>'+(t?'🟠 ĐỘI B':'🔵 ĐỘI A')+'</h3><div class=party-team-slots>';for(let j=0;j<2;j++)html+=team[j]?tile(team[j],j):'<div class=party-empty>＋<br>Đang chờ đồng đội</div>';html+='</div></div>'}}
 else html+='<h3>⚔️ Đội hình người chơi</h3><div class=party-roster>'+ps.map(tile).join('')+'</div>';
 if(PARTY.host){html+='<div class=row><span><b>🎮 Chế độ</b><br><small>1v1 · 2v2 · Tự do 2–6 người</small></span><select id=pmode onchange="PARTY.mode=this.value;partyLobbyDraw()"><option value=duel>⚔️ 1v1</option><option value=teams>🛡️ 2v2</option><option value=ffa>🔥 Tự do (2–6)</option></select></div>';
 html+='<div class=row><span><b>📚 Môn học</b></span><select id=psub onchange="PARTY.subject=this.value===\'all\'?\'all\':Number(this.value);partyLobbyDraw()"><option value=all>🎲 Tất cả môn</option>'+SJ.map((s,i)=>'<option value="'+i+'">'+pEsc(s[1]+' '+s[0])+'</option>').join('')+'</select></div><p class=mu>Đổi avatar/skin tại menu nhân vật.</p><button class=b onclick=partyLaunch()>🚀 Bắt đầu</button>'}
 else html+='<p class=mu>Đang chờ chủ phòng bắt đầu…</p>';
 html+='</div>'+skillPanel();app.innerHTML=html;const ms=document.querySelector('#pmode'),ss=document.querySelector('#psub');if(ms)ms.value=mode;if(ss)ss.value=String(subject);
};
const _questionLook=partyQuestion;
partyQuestion=function(){if(!PARTY||PARTY.state!=='play')return;_questionLook();try{const c=app.querySelector('.c');if(!c)return;c.classList.add('arena-question');const minis=partyMembers().map(p=>'<span>'+pEsc(p.presence.partyAvatar||p.presence.partyAv||'🧙')+' '+pEsc(p.presence.partyNick||'Người chơi')+' · '+(Number(p.presence.partyI)||0)+'/10</span>').join('');const row=c.querySelector('.row');if(row)row.insertAdjacentHTML('afterend','<div class=arena-mini>'+minis+'</div>')}catch(e){}};

})();


/* Final polish: skin reveal, arena entrance and responsive motion. */
const polishCss=document.createElement('style');
polishCss.textContent=`
.look-preview{perspective:900px}
.look-avatar.skin-reveal{animation:skinReveal .72s cubic-bezier(.2,.8,.2,1) both}
.look-skin{transition:transform .2s,filter .2s;position:relative;overflow:hidden}
.look-skin:hover{transform:translateY(-4px);filter:brightness(1.12)}
.look-pick{transition:transform .18s,box-shadow .18s}
.look-pick:active,.look-skin button:active{transform:scale(.96)}
.arena-intro{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:radial-gradient(circle at center,#25466fee,#080e1df5);color:white;text-align:center;animation:introFade 1.35s ease both;pointer-events:none}
.arena-intro-inner{animation:introZoom 1.1s cubic-bezier(.16,1,.3,1) both;padding:24px}
.arena-intro h1{font-size:clamp(2rem,7vw,4rem);margin:8px 0;text-shadow:0 5px 24px #0009}
.arena-intro .intro-icons{font-size:clamp(2.5rem,9vw,5rem);letter-spacing:.12em;animation:introPulse .7s ease-in-out infinite alternate}
.arena-intro p{opacity:.85}
.party-player{transition:transform .2s,box-shadow .2s}
.party-player:hover{transform:translateY(-5px);box-shadow:0 12px 28px #0003}
.party-team{position:relative;overflow:hidden}
.party-team:before{content:'';position:absolute;inset:0;pointer-events:none;opacity:.12;background:linear-gradient(110deg,transparent, currentColor,transparent);transform:translateX(-120%);animation:teamSweep 2.8s ease-in-out infinite}
.party-team-slots{position:relative}
.arena-mini span{animation:partyEnter .3s both}
@keyframes skinReveal{0%{opacity:.5;transform:rotateY(-22deg) scale(.82);filter:brightness(1.8)}65%{transform:rotateY(8deg) scale(1.06)}100%{opacity:1;transform:none;filter:none}}
@keyframes introFade{0%{opacity:0}12%,72%{opacity:1}100%{opacity:0}}
@keyframes introZoom{0%{opacity:0;transform:scale(.65) translateY(20px)}45%{opacity:1;transform:scale(1.06)}100%{transform:scale(1)}}
@keyframes introPulse{to{transform:scale(1.08);filter:drop-shadow(0 0 18px #fff8)}}
@keyframes teamSweep{0%,65%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
@media(max-width:520px){.party-team-slots{grid-template-columns:1fr 1fr}.party-player{min-height:125px;padding:8px}.party-player .pav{font-size:2.1rem}.look-skins{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.look-avatar.skin-reveal,.arena-intro,.arena-intro-inner,.party-team:before,.party-player,.look-skin,.look-pick{animation:none!important;transition:none!important}}
`;
document.head.appendChild(polishCss);
function revealLook(){const node=app.querySelector('.look-avatar');if(node){node.classList.remove('skin-reveal');void node.offsetWidth;node.classList.add('skin-reveal')}}
const _pickLookPolish=pickLookAvatar;
pickLookAvatar=function(i){_pickLookPolish(i);revealLook()};
const _buyLookPolish=buyLookSkin;
buyLookSkin=function(id){const before=lookId();_buyLookPolish(id);if(lookId()!==before)revealLook()};
const _equipLookPolish=equipLookSkin;
equipLookSkin=function(id){const before=lookId();_equipLookPolish(id);if(lookId()!==before)revealLook()};
const _partyStartPolish=partyStart;
partyStart=function(seed,mode,subject){
 const wasLobby=!!(PARTY&&PARTY.state==='lobby');
 _partyStartPolish(seed,mode,subject);
 if(!wasLobby||!PARTY||PARTY.state!=='play')return;
 try{
  const label={duel:'ĐỐI ĐẦU 1V1',teams:'ĐẠI CHIẾN 2V2',ffa:'ĐẤU TRƯỜNG TỰ DO'}[PARTY.mode]||'TRẬN ĐẤU BẮT ĐẦU';
  const players=partyMembers().slice(0,4).map(p=>pEsc((p.presence&&p.presence.partyAvatar)||'🧙')).join('  ');
  const intro=document.createElement('div');intro.className='arena-intro';
  intro.innerHTML='<div class=arena-intro-inner><div class=intro-icons>'+players+'</div><h1>'+label+'</h1><p>Chuẩn bị kiến thức · Chinh phục đấu trường</p></div>';
  document.body.appendChild(intro);setTimeout(()=>intro.remove(),1450);
  const card=app.querySelector('.c');if(card){card.classList.add('arena-question');card.style.animation='questionIn .55s ease-out both'}
 }catch(e){}
};


/* Match-end podium cards: celebrate the whole room, not just the score line. */
const podiumCss=document.createElement('style');
podiumCss.textContent=`
.result-podium{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:9px;margin:16px 0}
.result-card{border:1px solid var(--ln);border-radius:16px;padding:12px;text-align:center;color:white;position:relative;overflow:hidden;animation:podiumRise .55s cubic-bezier(.2,.8,.2,1) both}
.result-card:first-child{outline:2px solid #f4ca63;box-shadow:0 8px 25px #e5b94a30}
.result-card .result-avatar{font-size:2.5rem;display:block;filter:drop-shadow(0 4px 5px #0008)}
.result-card b,.result-card small{display:block;overflow-wrap:anywhere}
.result-card small{opacity:.85;margin-top:4px}
.result-rank{font-size:.75rem;letter-spacing:.08em;font-weight:800;opacity:.9}
.result-spark{position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 25%,#ffffff24 48%,transparent 68%);transform:translateX(-120%);animation:teamSweep 2.2s ease-in-out infinite}
@keyframes podiumRise{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.result-card,.result-spark{animation:none!important}}
`;
document.head.appendChild(podiumCss);
const _finishPodium=partyFinish;
partyFinish=function(){
 _finishPodium();
 try{
  if(!PARTY||PARTY.state!=='result')return;
  const card=app.querySelector('.c');if(!card)return;
  const sorted=partyMembers().slice().sort((a,b)=>(Number(b.presence&&b.presence.partyScore)||0)-(Number(a.presence&&a.presence.partyScore)||0));
  const medals=['🥇','🥈','🥉'];
  const podium=sorted.map((p,i)=>{
   const pr=p.presence||{},skin=look(pr.partySkin).id,cls=CL[Math.max(0,Math.min(CL.length-1,Number(pr.partyCls)||0))][0];
   return '<div class=result-card style="'+lookStyle(skin)+';animation-delay:'+(i*.09)+'s"><span class=result-spark></span><span class=result-rank>'+(medals[i]||('#'+(i+1)))+'</span><span class=result-avatar>'+pEsc(pr.partyAvatar||pr.partyAv||'🧙')+'</span><b>'+pEsc(pr.partyNick||'Người chơi')+'</b><small>'+pEsc(cls)+'</small><small><b>'+(Number(pr.partyScore)||0)+' điểm</b></small></div>';
  }).join('');
  const h=card.querySelector('h2');
  if(h)h.insertAdjacentHTML('afterend','<div class=result-podium>'+podium+'</div>');
 }catch(e){}
};


/* ===== UX PATCH: math keypad, animated 1v1 queue and ready-up lobby ===== */
const uxStyle=document.createElement('style');
uxStyle.textContent=`
.math-pad{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;padding:10px;border:1px solid var(--ln);border-radius:14px;background:var(--tb)}
.math-pad button{min-width:42px;margin:0;padding:8px 10px;font-weight:700;background:var(--pn);color:var(--ink)}
.math-pad button:active{transform:scale(.94)}
.queue-arena{position:relative;overflow:hidden;border-radius:18px;padding:20px;margin:12px 0;background:radial-gradient(ellipse at 50% 0%,#4268a866,transparent 65%),linear-gradient(135deg,#111b38,#202b52 55%,#121a33);color:#fff;text-align:center;min-height:210px;display:grid;place-items:center}
.queue-orbit{position:absolute;width:170px;height:170px;border:1px solid #ffffff38;border-radius:50%;animation:queueSpin 5s linear infinite}
.queue-orbit:before,.queue-orbit:after{content:'';position:absolute;width:10px;height:10px;border-radius:50%;background:#7de4ff;box-shadow:0 0 18px #7de4ff}
.queue-orbit:before{top:15px;left:25px}.queue-orbit:after{bottom:20px;right:18px;background:#ffbd68;box-shadow:0 0 18px #ffbd68}
.queue-vs{position:relative;display:flex;align-items:center;justify-content:center;gap:22px;font-size:clamp(2.3rem,9vw,4rem);z-index:1}
.queue-vs .qv{animation:queueFloat 1.8s ease-in-out infinite alternate;filter:drop-shadow(0 5px 12px #0008)}
.queue-vs .qv:last-child{animation-delay:.5s}
.queue-search{font-weight:800;letter-spacing:.12em;margin-top:12px}
.queue-dots:after{content:'';animation:queueDots 1.2s steps(4,end) infinite}
.queue-meter{height:7px;background:#ffffff28;border-radius:9px;overflow:hidden;margin:12px auto 0;max-width:260px}
.queue-meter i{display:block;height:100%;width:35%;border-radius:9px;background:linear-gradient(90deg,#70d6ff,#ffc66d);animation:queueMeter 2.4s ease-in-out infinite}
.queue-vs-card{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin:12px 0}
.queue-fighter{border:1px solid var(--ln);border-radius:16px;padding:14px 8px;text-align:center;background:var(--tb);min-width:0}
.queue-fighter .qf-avatar{font-size:2.5rem;display:block}
.queue-fighter small{display:block;overflow-wrap:anywhere}
.queue-vs-mark{font-size:1.5rem;font-weight:900;color:var(--gd)}
.lobby-hero{border-radius:18px;padding:18px;color:#fff;background:radial-gradient(circle at 90% 0%,#ffffff30,transparent 40%),linear-gradient(120deg,#17284e,#315d80);margin-bottom:12px}
.lobby-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
.lobby-slot{border:1px solid var(--ln);border-radius:15px;padding:12px;background:var(--tb);min-height:104px;display:flex;align-items:center;gap:10px;position:relative;overflow:hidden}
.lobby-slot.empty{border-style:dashed;opacity:.75;justify-content:center;text-align:center}
.lobby-slot .ls-av{font-size:2rem;flex:none}
.lobby-slot.ready{border-color:#18a879;box-shadow:inset 0 0 0 1px #18a87955}
.ready-tag{font-size:.72rem;font-weight:800;color:#18a879}
.lobby-action{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px}
.lobby-action button{flex:1;min-width:135px}
@keyframes queueSpin{to{transform:rotate(360deg)}}
@keyframes queueFloat{to{transform:translateY(-9px) rotate(5deg)}}
@keyframes queueDots{0%{content:''}25%{content:'.'}50%{content:'..'}75%,100%{content:'...'}}
@keyframes queueMeter{0%{transform:translateX(-120%)}100%{transform:translateX(360%)}}
@media(max-width:420px){.lobby-grid{grid-template-columns:1fr}.queue-vs-card{gap:5px}.queue-fighter{padding:10px 4px}}
@media(prefers-reduced-motion:reduce){.queue-orbit,.queue-vs .qv,.queue-dots:after,.queue-meter i{animation:none!important}}
`;
document.head.appendChild(uxStyle);
const MATH_KEYS=['x','²','³','√','π','÷','×','−','+','±','(',')','≤','≥','=' ,'^'];
function addMathPad(inputId){
 const input=document.getElementById(inputId);if(!input||!input.parentNode)return;
 const old=document.getElementById(inputId+'-pad');if(old)old.remove();
 const pad=document.createElement('div');pad.className='math-pad';pad.id=inputId+'-pad';
 pad.setAttribute('aria-label','Bàn phím ký hiệu toán học');
 MATH_KEYS.forEach(k=>{const b=document.createElement('button');b.type='button';b.textContent=k;b.onclick=()=>{const el=document.getElementById(inputId);if(!el)return;const a=el.selectionStart==null?el.value.length:el.selectionStart,z=el.selectionEnd==null?a:el.selectionEnd;el.value=el.value.slice(0,a)+k+el.value.slice(z);el.focus();el.setSelectionRange(a+k.length,a+k.length);el.dispatchEvent(new Event('input',{bubbles:true}))};pad.appendChild(b)});
 input.parentNode.insertBefore(pad,input.nextSibling);
}
function mathPadAfterDraw(){addMathPad('fi')}
const _drawMath=draw;
draw=function(){_drawMath();if(B&&B.ph==='q'&&B.cq&&!B.cq[3])mathPadAfterDraw()};
const _mtQMath=mtQ;
mtQ=function(){_mtQMath();if(OM&&OM.state==='play'&&kd(OM.qs[OM.i])==='f')addMathPad('fi')};
const _partyQuestionMath=partyQuestion;
partyQuestion=function(){_partyQuestionMath();if(PARTY&&PARTY.state==='play'&&kd(PARTY.qs[PARTY.i])==='f')addMathPad('panswer')};
const _mmStartVisual=mmStart;
mmStart=async function(){
 // mmStart renders asynchronously after loading the avatar thumbnail.
 // Wait for its final app.innerHTML before adding the queue animation,
 // otherwise the render below immediately deletes the animation node.
 await _mmStartVisual();
 if(ON.st!=='q')return;
 const c=app.querySelector('.c');if(!c)return;
 c.querySelectorAll('.queue-arena,.queue-tip').forEach(n=>n.remove());
 const visual=document.createElement('div');visual.className='queue-arena';
 visual.innerHTML='<div><div class=queue-orbit></div><div class=queue-vs><span class=qv>'+mmAv(S.av||'🧙',S.avImg,64)+'</span><b>VS</b><span class=qv>❔</span></div><div class=queue-search>ĐANG TÌM ĐỐI THỦ<span class=queue-dots></span></div><div class=queue-meter><i></i></div><p style="opacity:.8;margin:10px 0 0">Đấu trường đang dò tìm đối thủ ngang trình</p></div>';
 const anchor=c.querySelector('#mmc');
 if(anchor)anchor.insertAdjacentElement('beforebegin',visual);else c.appendChild(visual);
 const tip=document.createElement('p');tip.className='mu queue-tip';tip.textContent='Giữ màn hình mở để không bỏ lỡ trận đấu. Bạn sẽ thấy thông tin đối thủ ngay khi ghép thành công.';c.appendChild(tip);
};
const _mtTickVisual=mtTick;
let _queueTickErrorAt=0;
mtTick=function(){
 try{_mtTickVisual()}catch(err){if(Date.now()-_queueTickErrorAt>5000){_queueTickErrorAt=Date.now();console.warn('Lỗi cập nhật phòng 1v1:',err)}}
 /* Do not overwrite #mtm here: the base countdown owns that status element. */
};
window.cancelMatchedWait=function(){
 if(OM){try{clearInterval(OM.iv);clearInterval(OM.qt);OM.nr&&OM.nr.presence({rdy:null,done:null}).catch(()=>{});OM.nr&&OM.nr.leave&&OM.nr.leave()}catch(e){}OM=null}
 ON.st='idle';onlineScr();
};
function partyToggleReady(){
 if(!PARTY||PARTY.state!=='lobby')return;
 PARTY.ready=!PARTY.ready;
 PARTY.room.presence({partyReady:PARTY.ready?1:0}).then(()=>partyLobbyDraw()).catch(()=>{PARTY.ready=!PARTY.ready;alert('Không cập nhật được trạng thái sẵn sàng. Hãy thử lại.')});
}
partyLobbyDraw=function(){
 if(!PARTY||PARTY.state!=='lobby')return;
 const ps=partyMembers(),me=ps.find(p=>p.isMe),allReady=ps.length>=2&&ps.every(p=>p.presence.partyReady===1);
 const escName=v=>pEsc(String(v||'Người chơi').slice(0,18));
 let html=H()+'<button class=l onclick="partyLeave()">← Rời phòng</button><div class=c>';
 html+='<div class=lobby-hero><div style="opacity:.8;font-size:.78rem;letter-spacing:.12em;font-weight:800">ĐẤU TRƯỜNG TRI THỨC · MULTIPLAYER</div><h2>⚔️ Phòng '+pEsc(PARTY.code)+'</h2><p>Gọi đồng đội vào trận — chỉ bắt đầu khi mọi người đã sẵn sàng.</p><div style="font-size:1.4rem;letter-spacing:4px"><b>'+pEsc(PARTY.code)+'</b> <button onclick="navigator.clipboard&&navigator.clipboard.writeText(\''+PARTY.code+'\')">Sao chép mã</button></div></div>';
 html+='<div class=row style="justify-content:space-between"><b>👥 Người chơi</b><b>'+ps.length+'/6</b></div><div class=lobby-grid>';
 ps.forEach(p=>{const pr=p.presence||{},isReady=pr.partyReady===1;html+='<div class="lobby-slot '+(isReady?'ready':'')+'"><span class=ls-av>'+pEsc(pr.partyAv||'🧙')+'</span><div style="min-width:0"><b>'+escName(pr.partyNick)+'</b><small style="display:block">'+(pr.partyHost?'👑 Chủ phòng':'Đồng đội')+'</small><span class=ready-tag>'+(isReady?'✓ ĐÃ SẴN SÀNG':'◷ ĐANG CHUẨN BỊ')+'</span></div></div>'});
 for(let i=ps.length;i<Math.min(6,PARTY.mode==='teams'?4:6);i++)html+='<div class="lobby-slot empty"><div><div style="font-size:1.6rem">＋</div><small>Đang chờ đồng đội…</small></div></div>';
 html+='</div>';
 if(PARTY.host)html+='<label for=pmode><b>Chế độ trận đấu</b></label><select id=pmode style="width:100%;padding:10px;border-radius:10px;margin-top:6px" onchange="PARTY.mode=this.value"><option value=versus>⚔️ Đối kháng — tính điểm riêng</option><option value=coop>🛡️ Hợp tác — cộng điểm đội</option></select>';
 html+='<div class=lobby-action><button class="'+(PARTY.ready?'':'b')+'" onclick="partyToggleReady()">'+(PARTY.ready?'✓ Đã sẵn sàng · Bấm để hủy':'⚡ Tôi đã sẵn sàng')+'</button>';
 if(PARTY.host)html+='<button class=b '+(allReady?'':'disabled')+' onclick="partyLaunch()">🚀 Bắt đầu trận</button>';
 html+='</div><p class=mu>'+(ps.length<2?'Cần ít nhất 2 người trong phòng.':allReady?'Tất cả đã sẵn sàng! Chủ phòng có thể bắt đầu.':'Đang chờ '+ps.filter(p=>p.presence.partyReady!==1).length+' người sẵn sàng.')+'</p><button onclick="partyLeave()">Rời phòng</button></div>';
 app.innerHTML=html;const sel=document.querySelector('#pmode');if(sel)sel.value=PARTY.mode;
};
const _partyLaunchReady=partyLaunch;
partyLaunch=async function(){
 if(!PARTY||!PARTY.host||PARTY.state!=='lobby')return;
 const ps=partyMembers();if(ps.length<2||!ps.every(p=>p.presence.partyReady===1)){partyLobbyDraw();return}
 return _partyLaunchReady();
};


/* ===== ARENA FINISHER: synced 3-2-1 countdown, dash-in and lobby mode fix ===== */
(function(){
'use strict';
if(typeof PARTY==='undefined'||typeof partyStart!=='function'||typeof partyQuestion!=='function')return;
const arenaFx=document.createElement('style');
arenaFx.textContent=`
.arena-countdown{position:fixed;inset:0;z-index:10001;display:grid;place-items:center;overflow:hidden;pointer-events:auto;color:#fff;background:radial-gradient(circle at center,#253d70ed,#080d1cf7 72%);animation:arenaCurtain .28s ease-out both}
.arena-countdown:before,.arena-countdown:after{content:'';position:absolute;top:0;bottom:0;width:42%;background:linear-gradient(90deg,#182a4f,#345c87);box-shadow:0 0 35px #0008}
.arena-countdown:before{left:0;transform:translateX(-105%);animation:dashLeft .62s cubic-bezier(.2,.8,.2,1) both}
.arena-countdown:after{right:0;transform:translateX(105%);animation:dashRight .62s cubic-bezier(.2,.8,.2,1) both}
.arena-count-number{position:relative;z-index:2;font-size:clamp(6rem,25vw,12rem);font-weight:1000;line-height:1;text-shadow:0 8px 30px #000b,0 0 35px #9de8ff99;animation:countPop .72s cubic-bezier(.16,1,.3,1) both}
.arena-count-label{position:absolute;z-index:2;top:calc(50% + 5.5rem);font-size:clamp(.85rem,3vw,1.25rem);font-weight:900;letter-spacing:.22em;text-align:center}
.arena-countdown.go .arena-count-number{color:#ffe08a;text-shadow:0 0 35px #ffcf65}
.arena-countdown.go{animation:arenaOut .42s ease-in both}
.arena-dash-in{animation:arenaDashIn .58s cubic-bezier(.16,1,.3,1) both!important}
.arena-dash-in .q{animation:arenaQuestionPop .55s .12s cubic-bezier(.16,1,.3,1) both}
.arena-round-flash{position:fixed;inset:0;z-index:9998;pointer-events:none;background:linear-gradient(110deg,transparent,#9de8ff55,transparent);animation:roundFlash .55s ease-out both}
@keyframes arenaCurtain{from{opacity:0}to{opacity:1}}
@keyframes dashLeft{to{transform:translateX(0)}}
@keyframes dashRight{to{transform:translateX(0)}}
@keyframes countPop{0%{opacity:0;transform:scale(2.4) rotate(-8deg);filter:blur(8px)}45%{opacity:1;transform:scale(.88) rotate(2deg);filter:blur(0)}70%{transform:scale(1.08)}100%{transform:scale(1)}}
@keyframes arenaOut{to{opacity:0;transform:scale(1.08)}}
@keyframes arenaDashIn{from{opacity:0;transform:translateY(34px) scale(.96);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}
@keyframes arenaQuestionPop{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
@keyframes roundFlash{from{opacity:0}25%{opacity:1}to{opacity:0}}
@media(prefers-reduced-motion:reduce){.arena-countdown,.arena-countdown:before,.arena-countdown:after,.arena-count-number,.arena-dash-in,.arena-dash-in .q,.arena-round-flash{animation:none!important}}
`;
document.head.appendChild(arenaFx);
const previousQuestion=partyQuestion;
let firstQuestionAfterStart=false;
partyQuestion=function(){
 previousQuestion();
 if(!PARTY||PARTY.state!=='play')return;
 const first=firstQuestionAfterStart;
 if(first){
  firstQuestionAfterStart=false;
  // Pause the visible question timer while the intro countdown runs.
  PARTY.qStart=(PARTY.qStart||Date.now())+3000;
  const overlay=document.createElement('div');
  overlay.className='arena-countdown';
  overlay.innerHTML='<div class=arena-count-number>3</div><div class=arena-count-label>CHUẨN BỊ XUẤT PHÁT</div>';
  document.body.appendChild(overlay);
  const number=overlay.querySelector('.arena-count-number');
  const label=overlay.querySelector('.arena-count-label');
  let n=3;
  const step=()=>{
   if(!overlay.isConnected)return;
   n--;
   if(n>0){number.textContent=String(n);label.textContent=n===2?'VÀO VỊ TRÍ':'SẴN SÀNG';number.style.animation='none';void number.offsetWidth;number.style.animation='countPop .72s cubic-bezier(.16,1,.3,1) both';}
   else{number.textContent='GO!';label.textContent='CHIẾN ĐẤU!';overlay.classList.add('go');setTimeout(()=>overlay.remove(),430);const c=app.querySelector('.c');if(c)c.classList.add('arena-dash-in');const flash=document.createElement('div');flash.className='arena-round-flash';document.body.appendChild(flash);setTimeout(()=>flash.remove(),600)}
  };
  setTimeout(step,1000);setTimeout(step,2000);setTimeout(step,3000);
 }
};
const previousStart=partyStart;
partyStart=function(seed,mode,subject){
 if(!PARTY||PARTY.state!=='lobby')return previousStart(seed,mode,subject);
 firstQuestionAfterStart=true;
 return previousStart(seed,mode,subject);
};
// The ready lobby must preserve the modes understood by the match engine.
const oldLobby=partyLobbyDraw;
partyLobbyDraw=function(){
 oldLobby();
 const sel=document.getElementById('pmode');
 if(!sel||!PARTY||PARTY.state!=='lobby')return;
 sel.innerHTML='<option value=duel>⚔️ 1v1</option><option value=teams>🛡️ 2v2</option><option value=ffa>🔥 Tự do (2–6)</option>';
 sel.value=['duel','teams','ffa'].includes(PARTY.mode)?PARTY.mode:'duel';
};
})();

/* ===== BIG QUESTION EXPANSION + WORLD DECOR ===== */
(function(){
if(typeof Q==='undefined'||!Array.isArray(Q)||window.__questionPackV2)return;
window.__questionPackV2=true;
const EXTRA=[
[0,1,"Giá trị của biểu thức 3²+4² là:",["7","12","25","49"],2,"3²+4²=9+16=25."],
[0,1,"Nếu 2x+5=17 thì x bằng:",null,["6"],"2x=12 nên x=6."],
[0,1,"Số nào sau đây là số nguyên tố?",["21","27","29","33"],2,"29 chỉ có hai ước dương là 1 và 29."],
[0,1,"Giá trị tuyệt đối của −15 là:",null,["15"],"|−15|=15."],
[0,1,"Tổng ba góc trong một tam giác bằng bao nhiêu độ?",null,["180"],"Tổng ba góc trong một tam giác bằng 180°."],
[0,2,"Nghiệm của phương trình 5x+2=3x+10 là:",null,["4"],"2x=8 nên x=4."],
[0,2,"Đường tròn bán kính 3 cm có chu vi (π=3,14) là:",null,["18,84","18.84"],"C=2πr=18,84 cm."],
[0,2,"Trung bình cộng của 4, 6, 8, 10 là:",null,["7"],"(4+6+8+10)/4=7."],
[0,3,"Phân tích x²−9 thành nhân tử:",["(x−3)(x+3)","(x−9)(x+1)","(x−3)²","(x+9)(x−1)"],0,"Hiệu hai bình phương: x²−9=(x−3)(x+3)."],
[0,3,"Giải bất phương trình 2x−4>6:",["x>5","x<5","x>1","x<1"],0,"2x>10 nên x>5."],

[1,1,"Đơn vị đo cường độ dòng điện là:",["Volt","Ampere","Ohm","Watt"],1,"Cường độ dòng điện đo bằng ampere (A)."],
[1,1,"Âm thanh không truyền được trong môi trường nào?",["Không khí","Nước","Thép","Chân không"],3,"Âm thanh cần môi trường vật chất để truyền."],
[1,1,"Dụng cụ đo nhiệt độ là:",["Nhiệt kế","Lực kế","Ampe kế","Vôn kế"],0,"Nhiệt kế dùng để đo nhiệt độ."],
[1,1,"Ánh sáng truyền trong chân không với tốc độ xấp xỉ:",["300 km/s","3.000 km/s","300.000 km/s","3.000.000 km/s"],2,"Tốc độ ánh sáng khoảng 300.000 km/s."],
[1,1,"Lực có thể làm vật thay đổi:",["Chỉ màu sắc","Chuyển động hoặc biến dạng","Chỉ khối lượng","Chỉ nhiệt độ"],1,"Lực có thể làm thay đổi chuyển động hoặc gây biến dạng."],
[1,2,"Một xe đi 150 km trong 3 giờ. Tốc độ trung bình là:",null,["50","50 km/h"],"v=s/t=150/3=50 km/h."],
[1,2,"Một vật có khối lượng 5 kg. Trọng lượng gần đúng (g=10) là:",null,["50","50 N"],"P=mg=5×10=50 N."],
[1,2,"Điện trở 4 Ω mắc vào hiệu điện thế 12 V. Cường độ dòng điện là:",null,["3","3 A"],"I=U/R=12/4=3 A."],
[1,3,"Một máy thực hiện công 600 J trong 20 s. Công suất là:",null,["30","30 W"],"P=A/t=600/20=30 W."],
[1,3,"Hai điện trở 2 Ω và 3 Ω mắc nối tiếp. Điện trở tương đương là:",null,["5","5 Ω"],"Mắc nối tiếp: R=R1+R2=5 Ω."],

[2,1,"Kí hiệu hóa học của vàng là:",["Ag","Au","Fe","Al"],1,"Vàng có kí hiệu Au."],
[2,1,"Dung dịch có pH nhỏ hơn 7 thường có tính:",["Acid","Base","Trung tính","Không xác định"],0,"pH<7 biểu thị môi trường acid."],
[2,1,"Công thức hóa học của khí oxygen là:",["O","O₂","O₃","CO₂"],1,"Oxygen trong không khí tồn tại chủ yếu dạng phân tử O₂."],
[2,1,"Chất nào là kim loại ở điều kiện thường?",["Lưu huỳnh","Oxygen","Đồng","Carbon"],2,"Đồng (Cu) là kim loại."],
[2,1,"Nước tinh khiết có công thức:",["H₂O","HO₂","H₂O₂","OH"],0,"Phân tử nước gồm hai H và một O."],
[2,2,"Một mol chất chứa khoảng bao nhiêu hạt?",["6,02×10²³","3×10⁸","9,8","1.000"],0,"Số Avogadro xấp xỉ 6,02×10²³."],
[2,2,"Khí nào làm đục nước vôi trong?",["O₂","CO₂","H₂","N₂"],1,"CO₂ tạo kết tủa CaCO₃ với nước vôi trong."],
[2,2,"Phản ứng hóa học là quá trình biến đổi:",["Chất này thành chất khác","Chỉ thay đổi trạng thái","Chỉ thay đổi kích thước","Chỉ hòa tan"],0,"Phản ứng hóa học tạo ra chất mới."],
[2,3,"Khối lượng mol của CO₂ (C=12, O=16) là:",null,["44","44 g/mol"],"M=12+2×16=44 g/mol."],
[2,3,"Dung dịch chứa 0,5 mol NaCl trong 2 lít có nồng độ mol là:",null,["0,25","0.25"],"C=n/V=0,5/2=0,25 mol/L."],

[3,1,"Cơ quan quang hợp chủ yếu của cây xanh là:",["Rễ","Thân gỗ","Lá","Hoa"],2,"Lá chứa nhiều lục lạp, là cơ quan quang hợp chủ yếu."],
[3,1,"Máu thuộc loại mô nào?",["Mô biểu bì","Mô liên kết","Mô cơ","Mô thần kinh"],1,"Máu là một dạng mô liên kết."],
[3,1,"Cơ quan nào bơm máu đi khắp cơ thể người?",["Phổi","Gan","Tim","Thận"],2,"Tim co bóp để bơm máu trong hệ tuần hoàn."],
[3,1,"Sinh vật sản xuất trong hệ sinh thái thường là:",["Thực vật xanh","Động vật ăn thịt","Nấm phân hủy","Động vật ăn cỏ"],0,"Thực vật xanh tự tổng hợp chất hữu cơ nhờ quang hợp."],
[3,1,"Vật chất di truyền chủ yếu của sinh vật là:",["DNA","Tinh bột","Cellulose","Nước"],0,"DNA lưu trữ thông tin di truyền ở phần lớn sinh vật."],
[3,2,"Quá trình cây xanh sử dụng ánh sáng để tổng hợp chất hữu cơ gọi là:",["Hô hấp","Quang hợp","Thoát hơi nước","Lên men"],1,"Quang hợp sử dụng năng lượng ánh sáng để tổng hợp chất hữu cơ."],
[3,2,"Cơ quan trao đổi khí chủ yếu ở người là:",["Dạ dày","Phổi","Thận","Ruột non"],1,"Phổi là nơi trao đổi O₂ và CO₂."],
[3,2,"Sinh vật phân giải trong chuỗi thức ăn có vai trò:",["Tạo ánh sáng","Phân hủy chất hữu cơ","Ngừng tuần hoàn","Tạo khoáng vật mới"],1,"Vi khuẩn và nấm phân giải xác và chất thải hữu cơ."],
[3,3,"Một tế bào nguyên phân 4 lần liên tiếp tạo ra bao nhiêu tế bào?",null,["16"],"2⁴=16 tế bào."],
[3,3,"Tế bào sinh dưỡng người thường có bao nhiêu nhiễm sắc thể?",null,["46"],"Tế bào sinh dưỡng người có 23 cặp, tổng cộng 46 NST."],

[4,1,"Chiến thắng Bạch Đằng năm 938 gắn với nhân vật nào?",["Ngô Quyền","Lý Thường Kiệt","Trần Quốc Tuấn","Lê Hoàn"],0,"Ngô Quyền lãnh đạo chiến thắng Bạch Đằng năm 938."],
[4,1,"Kinh đô của nước Âu Lạc đặt tại:",["Cổ Loa","Hoa Lư","Thăng Long","Phú Xuân"],0,"An Dương Vương xây thành Cổ Loa làm kinh đô Âu Lạc."],
[4,1,"Ngày Quốc khánh Việt Nam là:",["2/9/1945","30/4/1975","19/8/1945","7/5/1954"],0,"Ngày 2/9/1945, Tuyên ngôn Độc lập được đọc tại Hà Nội."],
[4,1,"Ai là người lãnh đạo cuộc khởi nghĩa Lam Sơn?",["Lê Lợi","Nguyễn Huệ","Phan Bội Châu","Trương Định"],0,"Lê Lợi lãnh đạo khởi nghĩa Lam Sơn."],
[4,1,"Văn minh Đông Sơn nổi tiếng với sản phẩm nào?",["Trống đồng","Giấy papyrus","Kim tự tháp","Đấu trường"],0,"Trống đồng Đông Sơn là hiện vật tiêu biểu."],
[4,2,"Chiến thắng Điện Biên Phủ diễn ra năm nào?",null,["1954"],"Chiến dịch Điện Biên Phủ kết thúc thắng lợi năm 1954."],
[4,2,"Nhà Trần đã tổ chức kháng chiến chống quân xâm lược nào vào thế kỉ XIII?",["Nguyên – Mông","Minh","Thanh","Tống"],0,"Đại Việt ba lần kháng chiến chống quân Nguyên – Mông."],
[4,2,"Phong trào Tây Sơn bùng nổ vào năm nào?",null,["1771"],"Phong trào Tây Sơn khởi nghĩa năm 1771."],
[4,2,"Ai đọc bản Tuyên ngôn Độc lập ngày 2/9/1945?",["Hồ Chí Minh","Võ Nguyên Giáp","Phạm Văn Đồng","Trường Chinh"],0,"Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập."],
[4,3,"Hiệp định Genève về Đông Dương được kí năm nào?",null,["1954"],"Hiệp định Genève được kí tháng 7 năm 1954."],

[5,1,"Tác giả bài thơ “Qua Đèo Ngang” là:",["Bà Huyện Thanh Quan","Hồ Xuân Hương","Xuân Diệu","Nguyễn Du"],0,"Bà Huyện Thanh Quan là tác giả Qua Đèo Ngang."],
[5,1,"Từ láy được tạo nên bằng cách:",["Lặp lại âm hoặc vần","Ghép hai từ trái nghĩa","Thêm số vào từ","Đảo vị trí câu"],0,"Từ láy có sự phối hợp lặp âm đầu, vần hoặc cả tiếng."],
[5,1,"Biện pháp tu từ so sánh thường sử dụng từ ngữ nào?",["như, tựa, giống","vì, nên","nhưng, tuy","nếu, thì"],0,"Các từ như, tựa, giống… thường tạo quan hệ so sánh."],
[5,1,"“Lão Hạc” là tác phẩm của nhà văn nào?",["Nam Cao","Ngô Tất Tố","Kim Lân","Thạch Lam"],0,"Nam Cao sáng tác truyện ngắn Lão Hạc."],
[5,1,"Thành phần chính của câu thường gồm:",["Chủ ngữ và vị ngữ","Trạng ngữ và phụ chú","Chỉ định ngữ","Chỉ hô ngữ"],0,"Câu đơn hai thành phần thường có chủ ngữ và vị ngữ."],
[5,2,"Tác phẩm “Vợ nhặt” do ai sáng tác?",["Kim Lân","Nam Cao","Tô Hoài","Nguyễn Minh Châu"],0,"Kim Lân viết truyện ngắn Vợ nhặt."],
[5,2,"“Đồng chí” là bài thơ của:",["Chính Hữu","Tố Hữu","Huy Cận","Chế Lan Viên"],0,"Chính Hữu sáng tác bài thơ Đồng chí."],
[5,2,"Phương thức biểu đạt chính của văn bản nghị luận là:",["Nghị luận","Miêu tả","Biểu cảm","Tự sự"],0,"Văn bản nghị luận dùng lí lẽ và bằng chứng để thuyết phục."],
[5,3,"“Ai đã đặt tên cho dòng sông?” là bút kí của:",["Hoàng Phủ Ngọc Tường","Nguyễn Tuân","Thạch Lam","Nguyễn Minh Châu"],0,"Tác phẩm là bút kí nổi tiếng của Hoàng Phủ Ngọc Tường."],
[5,3,"“Vợ chồng A Phủ” là tác phẩm của nhà văn:",["Tô Hoài","Kim Lân","Nam Cao","Nguyễn Huy Tưởng"],0,"Tô Hoài viết truyện Vợ chồng A Phủ."],

[6,1,"Phần mềm dùng để duyệt các trang web gọi là:",["Trình duyệt web","Bảng tính","Hệ điều hành","Trình biên dịch"],0,"Trình duyệt web dùng để truy cập và hiển thị trang web."],
[6,1,"Thiết bị nào là thiết bị nhập dữ liệu?",["Bàn phím","Màn hình","Loa","Máy chiếu"],0,"Bàn phím là thiết bị nhập."],
[6,1,"Mật khẩu an toàn nên có đặc điểm nào?",["Dài, khó đoán và độc nhất","Ngày sinh dễ nhớ","Tên của mình","123456"],0,"Mật khẩu mạnh dài, khó đoán và không dùng lại."],
[6,1,"Internet là:",["Mạng máy tính toàn cầu","Một phần mềm soạn thảo","Một loại CPU","Một thiết bị ngoại vi"],0,"Internet kết nối nhiều mạng máy tính trên phạm vi toàn cầu."],
[6,1,"Đơn vị thường dùng đo dung lượng lưu trữ lớn hơn byte là:",["Kilobyte","Kilogram","Kilometer","Kelvin"],0,"Kilobyte (KB) là đơn vị dung lượng dữ liệu."],
[6,2,"Trong bảng tính, công thức thường bắt đầu bằng kí tự nào?",["=","#","@","&"],0,"Công thức trong bảng tính thường bắt đầu bằng dấu bằng."],
[6,2,"Phishing là hình thức tấn công nhằm:",["Lừa lấy thông tin nhạy cảm","Tăng tốc máy tính","Nén dữ liệu","Sửa lỗi màn hình"],0,"Phishing giả mạo để dụ người dùng cung cấp mật khẩu hoặc dữ liệu."],
[6,2,"HTML chủ yếu dùng để:",["Tạo cấu trúc trang web","Quản lí bộ nhớ RAM","Diệt virus","Thiết kế vi mạch"],0,"HTML đánh dấu cấu trúc và nội dung trang web."],
[6,2,"Vòng lặp trong lập trình dùng để:",["Lặp lại một nhóm lệnh","Xóa hệ điều hành","Tăng độ phân giải","Mã hóa ổ cứng"],0,"Vòng lặp thực hiện lặp lại câu lệnh theo điều kiện hoặc số lần."],
[6,3,"Trong Python, len('hello') trả về:",null,["5"],"Chuỗi hello có 5 kí tự."]
];
Q.push(...EXTRA);
const style=document.createElement('style');
style.textContent=
'body{background-image:radial-gradient(ellipse at 8% 4%,rgba(67,119,180,.12),transparent 32%),radial-gradient(ellipse at 92% 18%,rgba(174,133,57,.10),transparent 28%),radial-gradient(ellipse at 50% 100%,rgba(50,145,126,.08),transparent 38%)}\n'+
'.w{position:relative;isolation:isolate}\n'+
'.w:before{content:"✦　·　✧　　　✦　　·　✧";position:fixed;z-index:-1;top:13vh;right:3vw;color:var(--gd);opacity:.22;font-size:clamp(18px,3vw,34px);letter-spacing:.35em;pointer-events:none;animation:worldTwinkle 5s ease-in-out infinite alternate}\n'+
'.w:after{content:"◈";position:fixed;z-index:-1;left:3vw;bottom:12vh;color:var(--ac);opacity:.13;font-size:clamp(48px,8vw,100px);pointer-events:none;animation:worldFloat 7s ease-in-out infinite}\n'+
'.c{position:relative;overflow:hidden;box-shadow:0 5px 18px rgba(20,35,70,.045);border-radius:15px;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}\n'+
'.c:before{content:"";position:absolute;inset:0 0 auto;height:3px;background:linear-gradient(90deg,transparent,var(--ac),var(--gd),transparent);opacity:.55;pointer-events:none}\n'+
'.c:after{content:"✧";position:absolute;right:12px;top:8px;color:var(--gd);opacity:.22;font-size:1.1rem;pointer-events:none}\n'+
'button{transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}\n'+
'button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 4px 12px rgba(20,35,70,.12)}\n'+
'button:active:not(:disabled){transform:translateY(1px) scale(.98)}\n'+
'.q{line-height:1.65}\n'+
'@keyframes worldTwinkle{from{opacity:.1;transform:translateY(0)}to{opacity:.34;transform:translateY(-9px)}}\n'+
'@keyframes worldFloat{50%{transform:translateY(-16px) rotate(12deg)}}\n'+
'@media(max-width:520px){.w:before{right:1vw;top:8vh}.w:after{left:0;bottom:8vh}}\n'+
'@media(prefers-reduced-motion:reduce){.w:before,.w:after{animation:none!important}}';
document.head.appendChild(style);
console.info('[Question Pack] Added '+EXTRA.length+' questions; total '+Q.length);
})();

/* ===== EXPANSION PACK III: curated question bank ===== */
(function(){
if(typeof Q==='undefined'||!Array.isArray(Q)||window.__questionPackV3)return;
window.__questionPackV3=true;
const X=[
/* MATHEMATICS */
[0,1,"Giá trị của 7×8−12 là:",null,["44"],"56−12=44."],
[0,1,"Phân số nào bằng 0,5?",["1/4","1/2","2/3","3/4"],1,"0,5=1/2."],
[0,1,"Số đối của −13 là:",null,["13"],"Số đối của −13 là 13."],
[0,1,"Chu vi hình vuông cạnh 6 cm là:",null,["24"],"P=4×6=24 cm."],
[0,1,"Số nào chia hết cho cả 2 và 5?",["25","30","42","63"],1,"Số chia hết cho cả 2 và 5 tận cùng bằng 0."],
[0,2,"Giải phương trình 3x−7=11:",null,["6"],"3x=18 nên x=6."],
[0,2,"Giá trị của (−3)²+2³ là:",null,["17"],"9+8=17."],
[0,2,"Một món hàng giá 200.000 đồng giảm 15%. Giá sau giảm là:",null,["170000","170.000"],"200.000×0,85=170.000 đồng."],
[0,2,"Diện tích tam giác có đáy 10 cm, chiều cao 6 cm là:",null,["30"],"S=10×6/2=30 cm²."],
[0,2,"BCNN nhỏ nhất khác 0 của 6 và 8 là:",null,["24"],"Bội chung nhỏ nhất của 6 và 8 là 24."],
[0,2,"Nếu f(x)=2x²−1 thì f(−2) bằng:",null,["7"],"2×4−1=7."],
[0,2,"Một lớp có 12 nam và 18 nữ. Tỉ lệ nam so với cả lớp là:",["2/5","3/5","2/3","1/2"],0,"12/(12+18)=12/30=2/5."],
[0,3,"Nghiệm của x²−5x+6=0 là:",["x=2 hoặc x=3","x=−2 hoặc x=−3","x=1 hoặc x=6","x=0 hoặc x=5"],0,"(x−2)(x−3)=0."],
[0,3,"Rút gọn (x²−4)/(x−2), với x≠2:",["x−2","x+2","x²+2","2x"],1,"x²−4=(x−2)(x+2), rút gọn còn x+2."],
[0,3,"Một cấp số cộng có u₁=4, công sai d=3. u₁₀ bằng:",null,["31"],"u₁₀=4+9×3=31."],
[0,3,"Nếu sin A=3/5 với A là góc nhọn thì cos A bằng:",null,["4/5"],"sin²A+cos²A=1, suy ra cos A=4/5."],
[0,3,"Giải hệ x+y=9 và x−y=3. Giá trị x là:",null,["6"],"Cộng hai phương trình: 2x=12, x=6."],
[0,3,"Đạo hàm của hàm số y=3x²−2x+1 là:",["6x−2","3x−2","6x+1","x²−2"],0,"Đạo hàm từng hạng: y'=6x−2."],
[0,3,"Xác suất gieo xúc xắc cân đối được số chẵn là:",null,["1/2"],"Có 3 kết quả chẵn trong 6 kết quả."],
[0,3,"Tổng các nghiệm của phương trình x²−7x+10=0 là:",null,["7"],"Theo Viète, tổng nghiệm bằng 7."],

/* PHYSICS */
[1,1,"Đơn vị SI của lực là:",["Joule","Newton","Watt","Pascal"],1,"Lực có đơn vị SI là newton (N)."],
[1,1,"Dụng cụ đo khối lượng thường dùng là:",["Cân","Nhiệt kế","Lực kế","Đồng hồ"],0,"Cân dùng để đo khối lượng."],
[1,1,"Hiện tượng nào là sự bay hơi?",["Nước đóng băng","Áo ướt khô dưới nắng","Hơi nước hóa giọt","Nước đông thành đá"],1,"Nước lỏng chuyển thành hơi là bay hơi."],
[1,1,"Âm thanh có tần số càng cao thì nghe càng:",["Trầm","Bổng","Nhỏ hơn","Chậm hơn"],1,"Tần số quyết định độ cao của âm."],
[1,1,"Nam châm hút mạnh các vật làm từ:",["Gỗ","Nhựa","Sắt","Thủy tinh"],2,"Sắt là vật liệu có tính sắt từ."],
[1,2,"Một người đi 2 km trong 20 phút. Tốc độ trung bình là:",null,["6","6 km/h"],"20 phút=1/3 giờ; v=2÷(1/3)=6 km/h."],
[1,2,"Một vật chịu lực 20 N và có khối lượng 4 kg. Gia tốc là:",null,["5","5 m/s²"],"Theo F=ma, a=20/4=5 m/s²."],
[1,2,"Hiệu điện thế 9 V đặt vào điện trở 3 Ω. Dòng điện là:",null,["3","3 A"],"I=U/R=9/3=3 A."],
[1,2,"Nhiệt lượng cần để làm nóng 1 kg nước thêm 1°C (c=4200 J/kg°C) là:",null,["4200","4200 J"],"Q=mcΔt=1×4200×1=4200 J."],
[1,2,"Một vật có thể tích 0,002 m³, khối lượng 4 kg. Khối lượng riêng là:",null,["2000","2000 kg/m³"],"D=m/V=4/0,002=2000 kg/m³."],
[1,2,"Ảnh qua gương phẳng có tính chất:",["Ảnh thật, nhỏ hơn vật","Ảnh ảo, lớn bằng vật","Ảnh thật, lớn hơn vật","Luôn bị đảo ngược trên dưới"],1,"Gương phẳng cho ảnh ảo, cùng kích thước vật."],
[1,3,"Một vật 2 kg tăng tốc từ 3 lên 7 m/s. Độ biến thiên động năng là:",null,["40","40 J"],"ΔW=½m(7²−3²)=1×40=40 J."],
[1,3,"Hai điện trở 6 Ω và 3 Ω mắc song song. Điện trở tương đương là:",null,["2","2 Ω"],"1/R=1/6+1/3=1/2 nên R=2 Ω."],
[1,3,"Một sóng có vận tốc 340 m/s và tần số 170 Hz. Bước sóng là:",null,["2","2 m"],"λ=v/f=340/170=2 m."],
[1,3,"Công của lực 10 N kéo vật đi 5 m cùng hướng lực là:",null,["50","50 J"],"A=Fs=10×5=50 J."],
[1,3,"Một máy có công suất 100 W hoạt động 60 giây tiêu thụ năng lượng:",null,["6000","6000 J"],"E=Pt=100×60=6000 J."],
[1,3,"Vật nổi cân bằng trên chất lỏng khi lực đẩy Archimedes:",["Nhỏ hơn trọng lượng","Bằng trọng lượng","Bằng 0","Lớn gấp đôi trọng lượng"],1,"Khi nổi cân bằng, lực đẩy bằng trọng lượng."],
[1,3,"Một thấu kính hội tụ có tiêu cự 20 cm. Vật đặt cách kính 40 cm cho ảnh cách kính:",null,["40","40 cm"],"1/f=1/d+1/d'; d=40=2f nên d'=40 cm."],
[1,3,"Điện năng tiêu thụ của thiết bị 500 W chạy 2 giờ là:",null,["1","1 kWh"],"0,5 kW×2 h=1 kWh."],
[1,3,"Một vật rơi tự do từ độ cao 20 m, bỏ qua cản không khí (g=10). Vận tốc chạm đất xấp xỉ:",null,["20","20 m/s"],"v=√(2gh)=√400=20 m/s."],

/* CHEMISTRY */
[2,1,"Kí hiệu hóa học của natri là:",["N","Na","Ne","Ni"],1,"Natri có kí hiệu Na."],
[2,1,"Khí chiếm tỉ lệ lớn nhất trong không khí khô là:",["Oxygen","Carbon dioxide","Nitrogen","Argon"],2,"Nitrogen chiếm khoảng 78% thể tích không khí."],
[2,1,"Chất nào sau đây là acid?",["HCl","NaOH","NaCl","CaO"],0,"HCl là hydrochloric acid."],
[2,1,"Kim loại thường ở thể lỏng tại nhiệt độ phòng là:",["Sắt","Thủy ngân","Nhôm","Kẽm"],1,"Thủy ngân (Hg) là kim loại lỏng ở điều kiện thường."],
[2,1,"Kí hiệu hóa học của bạc là:",["Ag","Au","Pb","Sn"],0,"Bạc có kí hiệu Ag."],
[2,2,"Nguyên tử trung hòa có 11 proton thì có bao nhiêu electron?",null,["11"],"Nguyên tử trung hòa có số electron bằng số proton."],
[2,2,"Chất nào là oxide?",["CO₂","NaCl","HCl","NH₃"],0,"CO₂ là oxide của carbon."],
[2,2,"Dung dịch base làm quỳ tím chuyển sang màu:",["Đỏ","Xanh","Vàng","Không đổi"],1,"Môi trường base làm quỳ tím hóa xanh."],
[2,2,"Phản ứng giữa acid và base tạo thành muối và:",["Oxygen","Hydrogen","Nước","Carbon"],2,"Phản ứng trung hòa tạo muối và nước."],
[2,2,"Trong công thức H₂SO₄ có bao nhiêu nguyên tử oxygen?",null,["4"],"Chỉ số 4 cho biết có bốn nguyên tử oxygen."],
[2,2,"Chất nào là hợp chất hữu cơ?",["CH₄","NaCl","H₂O","CaO"],0,"CH₄ là methane, một hợp chất hữu cơ."],
[2,3,"Số mol có trong 18 g nước (M=18 g/mol) là:",null,["1","1 mol"],"n=m/M=18/18=1 mol."],
[2,3,"Cân bằng N₂+H₂→NH₃. Hệ số của H₂ là:",null,["3"],"N₂+3H₂→2NH₃."],
[2,3,"Ở đktc theo quy ước 22,4 L/mol, 0,5 mol khí có thể tích:",null,["11,2","11.2"],"V=0,5×22,4=11,2 L."],
[2,3,"Trong 100 g dung dịch có 10 g muối. Nồng độ phần trăm là:",null,["10%","10"],"C%=10/100×100%=10%."],
[2,3,"Số oxi hóa của oxygen trong hầu hết hợp chất là:",null,["-2","−2"],"Oxygen thường có số oxi hóa −2."],
[2,3,"Một nguyên tử có 17 proton là nguyên tố:",["Cl","K","Ca","S"],0,"Số hiệu nguyên tử 17 là chlorine (Cl)."],
[2,3,"Khối lượng mol của CaCO₃ (Ca=40,C=12,O=16) là:",null,["100","100 g/mol"],"40+12+3×16=100 g/mol."],
[2,3,"Phản ứng tỏa nhiệt là phản ứng:",["Hấp thụ nhiệt từ môi trường","Giải phóng nhiệt ra môi trường","Không trao đổi năng lượng","Chỉ xảy ra khi có ánh sáng"],1,"Phản ứng tỏa nhiệt giải phóng nhiệt."],
[2,3,"Dung dịch có [H⁺]=10⁻³ mol/L có pH bằng:",null,["3"],"pH=−log[H⁺]=3."],

/* BIOLOGY */
[3,1,"Bào quan được xem là nhà máy năng lượng của tế bào là:",["Ribosome","Ti thể","Nhân","Không bào"],1,"Ti thể là nơi diễn ra phần lớn hô hấp tế bào."],
[3,1,"Cơ quan hấp thụ nước và muối khoáng chủ yếu của cây là:",["Lá","Hoa","Rễ","Quả"],2,"Lông hút ở rễ hấp thụ nước và ion khoáng."],
[3,1,"Động vật có xương sống thuộc nhóm nào?",["Cá","Giun đất","Ốc sên","Sứa"],0,"Cá là động vật có xương sống."],
[3,1,"Vitamin nào cơ thể có thể tổng hợp ở da khi tiếp xúc ánh nắng?",["Vitamin A","Vitamin B12","Vitamin C","Vitamin D"],3,"Da tổng hợp vitamin D dưới tác động tia UVB."],
[3,1,"Đơn vị cấu tạo và chức năng cơ bản của cơ thể sống là:",["Mô","Tế bào","Cơ quan","Hệ cơ quan"],1,"Tế bào là đơn vị cơ bản của sự sống."],
[3,2,"Quá trình phân giải glucose để giải phóng năng lượng trong tế bào là:",["Hô hấp tế bào","Quang hợp","Thoát hơi nước","Thụ phấn"],0,"Hô hấp tế bào giải phóng năng lượng từ chất hữu cơ."],
[3,2,"Ở người, nơi hấp thụ phần lớn chất dinh dưỡng là:",["Dạ dày","Ruột non","Ruột già","Thực quản"],1,"Ruột non có diện tích hấp thụ lớn nhờ các lông ruột."],
[3,2,"Cặp cơ quan bài tiết nước tiểu chính là:",["Phổi","Thận","Tim","Gan"],1,"Thận lọc máu và tạo nước tiểu."],
[3,2,"Thụ phấn là quá trình chuyển hạt phấn đến:",["Đầu nhụy","Đầu rễ","Lá","Thân"],0,"Hạt phấn được chuyển tới đầu nhụy."],
[3,2,"Trong chuỗi thức ăn, năng lượng truyền chủ yếu theo chiều:",["Sinh vật tiêu thụ đến sản xuất","Sinh vật sản xuất đến sinh vật tiêu thụ","Phân giải đến mặt trời","Không theo chiều nào"],1,"Năng lượng đi từ sinh vật sản xuất qua các bậc tiêu thụ."],
[3,2,"Kháng thể được tạo ra chủ yếu bởi:",["Tế bào lympho B biệt hóa","Hồng cầu","Tiểu cầu","Tế bào cơ"],0,"Tương bào phát triển từ lympho B và tiết kháng thể."],
[3,3,"Một đoạn DNA có 100 cặp base. Tổng số nucleotide là:",null,["200"],"Mỗi cặp base gồm hai nucleotide; 100 cặp có 200 nucleotide."],
[3,3,"Lai Aa×Aa, xác suất đời con có kiểu gene aa là:",null,["1/4","25%"],"Tỉ lệ kiểu gene 1AA:2Aa:1aa."],
[3,3,"Ở người, giao tử bình thường chứa bao nhiêu nhiễm sắc thể?",null,["23"],"Giao tử đơn bội có 23 nhiễm sắc thể."],
[3,3,"Quá trình giảm phân tạo ra tế bào con có bộ NST:",["Giữ nguyên","Tăng gấp đôi","Giảm một nửa","Không có NST"],2,"Giảm phân làm giảm số NST còn một nửa."],
[3,3,"Trong quang hợp, khí được cây hấp thụ từ môi trường là:",["Oxygen","Carbon dioxide","Nitrogen","Hydrogen"],1,"Cây hấp thụ CO₂ làm nguyên liệu quang hợp."],
[3,3,"Nếu một quần thể có 40 cá thể trong tổng số 200 cá thể, tần số tương đối là:",null,["20%","0,2"],"40/200=0,2=20%."],
[3,3,"Enzyme có bản chất chủ yếu là:",["Protein","Lipid","Tinh bột","DNA"],0,"Phần lớn enzyme là protein xúc tác sinh học."],
[3,3,"Đột biến gene là biến đổi trong:",["Cấu trúc DNA tại một gene","Số lượng cơ quan","Môi trường sống","Tập tính học được"],0,"Đột biến gene là biến đổi trong trình tự nucleotide của gene."],
[3,3,"Hệ miễn dịch có chức năng chính là:",["Vận chuyển oxygen","Bảo vệ cơ thể khỏi tác nhân gây bệnh","Tiêu hóa thức ăn","Điều hòa thân nhiệt duy nhất"],1,"Hệ miễn dịch nhận diện và chống lại tác nhân gây bệnh."],

/* HISTORY */
[4,1,"Văn Miếu – Quốc Tử Giám được xây dựng dưới triều đại nào?",["Lý","Trần","Hồ","Nguyễn"],0,"Văn Miếu được xây dựng năm 1070 dưới triều Lý."],
[4,1,"Ai là người dời đô từ Hoa Lư ra Đại La năm 1010?",["Lý Thái Tổ","Lý Thánh Tông","Trần Thái Tông","Lê Đại Hành"],0,"Lý Công Uẩn, tức Lý Thái Tổ, ban Chiếu dời đô."],
[4,1,"Tên gọi Thăng Long gắn với sự kiện dời đô năm:",["938","1010","1225","1428"],1,"Năm 1010, Đại La được đổi tên thành Thăng Long."],
[4,1,"Hai Bà Trưng khởi nghĩa chống ách đô hộ của:",["Nhà Hán","Nhà Đường","Nhà Minh","Nhà Tống"],0,"Khởi nghĩa năm 40 chống chính quyền Đông Hán."],
[4,1,"Ai là người lập ra triều Nguyễn năm 1802?",["Gia Long","Minh Mạng","Tự Đức","Thiệu Trị"],0,"Nguyễn Ánh lên ngôi, lấy niên hiệu Gia Long năm 1802."],
[4,2,"Chiến thắng Rạch Gầm – Xoài Mút diễn ra năm nào?",null,["1785"],"Quân Tây Sơn đánh tan quân Xiêm năm 1785."],
[4,2,"Hội nghị Diên Hồng được tổ chức dưới triều đại nào?",["Nhà Trần","Nhà Lý","Nhà Lê sơ","Nhà Nguyễn"],0,"Hội nghị Diên Hồng diễn ra dưới triều Trần."],
[4,2,"Ai là tác giả Bình Ngô đại cáo?",["Nguyễn Trãi","Lê Lợi","Nguyễn Du","Phan Huy Chú"],0,"Nguyễn Trãi soạn Bình Ngô đại cáo năm 1428."],
[4,2,"Phong trào Đông Du gắn với nhà yêu nước nào?",["Phan Bội Châu","Phan Châu Trinh","Nguyễn Thái Học","Huỳnh Thúc Kháng"],0,"Phan Bội Châu khởi xướng phong trào Đông Du."],
[4,2,"Cách mạng tháng Tám thành công vào năm:",null,["1945"],"Tổng khởi nghĩa tháng Tám diễn ra năm 1945."],
[4,3,"Nhà nước Văn Lang gắn với các vua:",["Hùng Vương","An Dương Vương","Ngô Vương","Đinh Tiên Hoàng"],0,"Các vua Hùng đứng đầu nhà nước Văn Lang."],
[4,3,"Bộ luật Hồng Đức được ban hành dưới triều vua:",["Lê Thánh Tông","Lê Thái Tổ","Trần Nhân Tông","Gia Long"],0,"Bộ luật Hồng Đức hoàn thiện dưới thời Lê Thánh Tông."],
[4,3,"Hiệp định Paris về chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam được kí năm:",null,["1973"],"Hiệp định Paris được kí ngày 27/1/1973."],
[4,3,"Ai lãnh đạo cuộc khởi nghĩa Yên Thế?",["Hoàng Hoa Thám","Nguyễn Trung Trực","Phan Đình Phùng","Cao Thắng"],0,"Hoàng Hoa Thám là thủ lĩnh tiêu biểu của khởi nghĩa Yên Thế."],
[4,3,"Triều đại nào đặt quốc hiệu Đại Cồ Việt?",["Đinh","Lý","Trần","Hậu Lê"],0,"Đinh Bộ Lĩnh đặt quốc hiệu Đại Cồ Việt năm 968."],
[4,3,"Chiến thắng Bạch Đằng năm 1288 gắn với vị tướng:",["Trần Hưng Đạo","Ngô Quyền","Lê Hoàn","Lý Thường Kiệt"],0,"Trần Quốc Tuấn chỉ huy chiến thắng Bạch Đằng năm 1288."],
[4,3,"Cuộc khởi nghĩa nào do Nguyễn Huệ lãnh đạo?",["Tây Sơn","Lam Sơn","Yên Thế","Bãi Sậy"],0,"Nguyễn Huệ là lãnh tụ phong trào Tây Sơn."],
[4,3,"Nhà nước Việt Nam Dân chủ Cộng hòa ra đời năm:",null,["1945"],"Nhà nước được tuyên bố thành lập ngày 2/9/1945."],
[4,3,"Chiến dịch Hồ Chí Minh kết thúc thắng lợi năm:",null,["1975"],"Chiến dịch kết thúc ngày 30/4/1975."],
[4,3,"Ai là người khởi xướng phong trào Duy Tân đầu thế kỉ XX?",["Phan Châu Trinh","Phan Bội Châu","Trương Định","Nguyễn Ái Quốc"],0,"Phan Châu Trinh chủ trương cải cách, duy tân đất nước."],

/* LITERATURE */
[5,1,"Tác giả Truyện Kiều là:",["Nguyễn Du","Nguyễn Trãi","Hồ Xuân Hương","Nguyễn Đình Chiểu"],0,"Truyện Kiều là kiệt tác của Nguyễn Du."],
[5,1,"Thể thơ lục bát gồm các dòng có số tiếng lần lượt là:",["6 và 8","7 và 7","5 và 7","8 và 8"],0,"Một cặp lục bát gồm dòng 6 tiếng và dòng 8 tiếng."],
[5,1,"Tác phẩm “Dế Mèn phiêu lưu ký” của:",["Tô Hoài","Nam Cao","Kim Lân","Nguyễn Nhật Ánh"],0,"Tô Hoài sáng tác Dế Mèn phiêu lưu ký."],
[5,1,"Từ đồng nghĩa là những từ có nghĩa:",["Giống hoặc gần giống nhau","Trái ngược nhau","Không liên quan","Luôn giống âm"],0,"Từ đồng nghĩa có nghĩa giống hoặc gần giống."],
[5,1,"Nhân vật bé Thu xuất hiện trong tác phẩm:",["Chiếc lược ngà","Làng","Lặng lẽ Sa Pa","Bến quê"],0,"Bé Thu là nhân vật trong truyện ngắn Chiếc lược ngà của Nguyễn Quang Sáng."],
[5,2,"Tác giả bài thơ “Sang thu” là:",["Hữu Thỉnh","Thanh Hải","Viễn Phương","Chính Hữu"],0,"Sang thu là bài thơ của Hữu Thỉnh."],
[5,2,"“Làng” là truyện ngắn của nhà văn:",["Kim Lân","Nam Cao","Tô Hoài","Nguyễn Tuân"],0,"Kim Lân viết truyện ngắn Làng."],
[5,2,"Tác phẩm “Bếp lửa” do ai sáng tác?",["Bằng Việt","Xuân Quỳnh","Tố Hữu","Huy Cận"],0,"Bằng Việt sáng tác bài thơ Bếp lửa."],
[5,2,"Trong văn tự sự, yếu tố quan trọng để phát triển câu chuyện là:",["Sự việc và nhân vật","Chỉ màu sắc","Chỉ số liệu","Chỉ âm thanh"],0,"Tự sự tập trung kể chuỗi sự việc gắn với nhân vật."],
[5,2,"Từ trái nghĩa với “lạc quan” là:",["Bi quan","Vui vẻ","Hy vọng","Tin tưởng"],0,"Bi quan là trạng thái đối lập với lạc quan."],
[5,3,"Tác phẩm “Người lái đò Sông Đà” của:",["Nguyễn Tuân","Nguyễn Du","Nam Cao","Tô Hoài"],0,"Đây là tùy bút của Nguyễn Tuân."],
[5,3,"Bài thơ “Đất Nước” trong trường ca Mặt đường khát vọng của:",["Nguyễn Khoa Điềm","Tố Hữu","Chế Lan Viên","Huy Cận"],0,"Đoạn trích Đất Nước thuộc trường ca của Nguyễn Khoa Điềm."],
[5,3,"Nhân vật ông Hai trong truyện ngắn Làng có tình cảm nổi bật là:",["Tình yêu làng gắn với tình yêu nước","Ham danh vọng","Thờ ơ với quê hương","Sợ lao động"],0,"Ông Hai yêu làng và đặt tình yêu nước lên trên tình cảm riêng."],
[5,3,"“Vội vàng” là bài thơ tiêu biểu của:",["Xuân Diệu","Hàn Mặc Tử","Nguyễn Bính","Tế Hanh"],0,"Vội vàng thể hiện cái tôi yêu đời của Xuân Diệu."],
[5,3,"Biện pháp nói quá chủ yếu nhằm:",["Nhấn mạnh, gây ấn tượng","Miêu tả chính xác tuyệt đối","Liệt kê sự vật","Tạo câu hỏi"],0,"Nói quá phóng đại mức độ để nhấn mạnh biểu cảm."],
[5,3,"Tác giả “Tuyên ngôn Độc lập” năm 1945 là:",["Hồ Chí Minh","Phạm Văn Đồng","Võ Nguyên Giáp","Nguyễn Ái Quốc"],0,"Chủ tịch Hồ Chí Minh soạn thảo Tuyên ngôn Độc lập."],
[5,3,"Tác phẩm “Chiếc thuyền ngoài xa” của:",["Nguyễn Minh Châu","Nguyễn Tuân","Kim Lân","Nguyễn Huy Thiệp"],0,"Nguyễn Minh Châu viết truyện ngắn Chiếc thuyền ngoài xa."],
[5,3,"Trong thơ, vần chân là vần được gieo ở:",["Cuối dòng thơ","Đầu dòng thơ","Giữa câu văn","Tên tác phẩm"],0,"Vần chân nằm ở cuối dòng thơ."],
[5,3,"“Tràng giang” là bài thơ của:",["Huy Cận","Xuân Diệu","Tố Hữu","Chính Hữu"],0,"Tràng giang là bài thơ nổi tiếng của Huy Cận."],
[5,3,"Tác giả truyện ngắn “Hai đứa trẻ” là:",["Thạch Lam","Nam Cao","Ngô Tất Tố","Vũ Trọng Phụng"],0,"Hai đứa trẻ là truyện ngắn của Thạch Lam."],

/* INFORMATICS */
[6,1,"CPU thường được gọi là:",["Bộ xử lí trung tâm","Bộ nhớ ngoài","Thiết bị nhập","Card âm thanh"],0,"CPU thực hiện lệnh và xử lí dữ liệu."],
[6,1,"Thiết bị nào dùng để xuất âm thanh?",["Loa","Chuột","Bàn phím","Máy quét"],0,"Loa là thiết bị đầu ra âm thanh."],
[6,1,"Đuôi tệp .jpg thường biểu thị loại tệp:",["Hình ảnh","Âm thanh","Văn bản thuần","Chương trình chạy"],0,"JPG là định dạng ảnh raster."],
[6,1,"Hành động nào giúp bảo vệ tài khoản trực tuyến?",["Bật xác thực hai yếu tố","Dùng chung mật khẩu","Gửi mã OTP cho người lạ","Tắt cập nhật bảo mật"],0,"Xác thực hai yếu tố tăng lớp bảo vệ tài khoản."],
[6,1,"RAM là loại bộ nhớ:",["Tạm thời","Chỉ đọc cố định","Quang học","Ngoài mạng"],0,"RAM lưu dữ liệu tạm thời khi máy đang hoạt động."],
[6,2,"Trong Python, kiểu dữ liệu của [1,2,3] là:",["list","tuple","str","dict"],0,"Dấu ngoặc vuông tạo list trong Python."],
[6,2,"Trong HTML, thẻ tạo liên kết thường là:",["Thẻ a","Thẻ p","Thẻ h1","Thẻ img"],0,"Thẻ a tạo hyperlink, thường dùng thuộc tính href."],
[6,2,"Trong CSS, thuộc tính đổi màu chữ là:",["color","font-size","padding","display"],0,"color đặt màu văn bản."],
[6,2,"Địa chỉ URL thường xác định:",["Vị trí tài nguyên trên mạng","Dung lượng RAM","Tốc độ CPU","Mật khẩu thiết bị"],0,"URL là địa chỉ định vị tài nguyên."],
[6,2,"Sao lưu dữ liệu giúp:",["Khôi phục khi mất hoặc hỏng dữ liệu","Tăng kích thước màn hình","Tăng tốc độ gõ","Tắt tường lửa"],0,"Backup tạo bản dự phòng để phục hồi dữ liệu."],
[6,2,"Trong mạng, HTTPS bổ sung cho HTTP cơ chế:",["Mã hóa kết nối bằng TLS","Tăng độ phân giải","Nén ảnh tự động","Tắt xác thực"],0,"HTTPS bảo vệ dữ liệu truyền bằng TLS."],
[6,3,"Trong Python, biểu thức 2**5 cho kết quả:",null,["32"],"** là toán tử lũy thừa; 2⁵=32."],
[6,3,"Trong Python, range(1,5) tạo dãy số nào?",["1,2,3,4","1,2,3,4,5","0,1,2,3,4","2,3,4,5"],0,"Điểm kết thúc 5 không được bao gồm."],
[6,3,"Thuật toán tìm kiếm nhị phân yêu cầu dữ liệu đầu vào phải:",["Được sắp xếp","Toàn số âm","Không có phần tử","Là chuỗi rỗng"],0,"Binary search dựa trên thứ tự đã sắp xếp."],
[6,3,"Trong cơ sở dữ liệu quan hệ, khóa chính dùng để:",["Định danh duy nhất mỗi bản ghi","Trang trí bảng","Mã hóa màn hình","Sắp xếp màu"],0,"Primary key phân biệt duy nhất từng hàng."],
[6,3,"Độ phức tạp thời gian của tìm kiếm tuyến tính trong trường hợp xấu nhất là:",["O(n)","O(1)","O(log n)","O(n²)"],0,"Có thể phải kiểm tra toàn bộ n phần tử."],
[6,3,"Trong Python, bool(0) trả về:",["False","True","None","0"],0,"Giá trị số 0 được xem là falsy."],
[6,3,"Một byte bằng bao nhiêu bit?",null,["8"],"1 byte = 8 bit."],
[6,3,"Mã hóa UTF-8 dùng để biểu diễn:",["Kí tự Unicode","Chỉ số nguyên âm","Chỉ hình ảnh","Tín hiệu analog"],0,"UTF-8 là cách mã hóa các kí tự Unicode."],
[6,3,"Trong Git, lệnh tạo một bản ghi thay đổi là:",["git commit","git clone","git status","git pull"],0,"git commit lưu snapshot thay đổi vào lịch sử repository."]
];
Q.push(...X);
const style=document.createElement('style');
style.textContent=
'.c{background-image:linear-gradient(135deg,rgba(255,255,255,.035),transparent 55%)}'+
'.q{font-size:clamp(1.02rem,2.2vw,1.2rem);letter-spacing:.005em}'+
'.o{min-height:46px;text-align:left;padding:11px 14px;border-radius:12px}'+
'.c .row{align-items:center;gap:10px}'+
'.question-progress{height:5px;border-radius:8px;background:rgba(130,150,180,.16);overflow:hidden}'+
'.question-progress i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--gd));border-radius:inherit}'+
'@media(prefers-reduced-motion:no-preference){.c{animation:cardArrive .28s ease-out both}@keyframes cardArrive{from{opacity:.65;transform:translateY(7px)}to{opacity:1;transform:none}}}';
document.head.appendChild(style);
console.info('[Question Pack III] Added '+X.length+' questions; total '+Q.length);
})();

(function(){
 const baseLobbyDraw=partyLobbyDraw;
 partyLobbyDraw=function(){
  baseLobbyDraw();
  if(!PARTY||PARTY.state!=='lobby')return;
  const card=app.querySelector('.c');if(!card)return;
  const ps=partyMembers(),cfg=PARTY.settings||(PARTY.settings={count:10,seconds:20});
  if(PARTY.host){
   ps.forEach(p=>{
    if(p.isMe||(p.presence&&p.presence.partyHost))return;
    const row=Array.from(card.querySelectorAll('.lobby-slot')).find(el=>el.textContent.includes(String(p.presence.partyNick||'')));
    if(!row||row.querySelector('.kick-player'))return;
    const b=document.createElement('button');b.className='kick-player';b.textContent='Kick';b.style.cssText='margin-left:auto;padding:6px 10px;border-radius:9px;border:1px solid #d66;background:#fff1f1;color:#a22;font-weight:700';
    b.onclick=async()=>{if(!confirm('Đuổi '+(p.presence.partyNick||'người chơi')+' khỏi phòng?'))return;try{await PARTY.room.kick(p.peer);partyLobbyDraw()}catch(err){alert('Không kick được: '+err.message)}};
    row.appendChild(b);
   });
   const box=document.createElement('div');box.style.cssText='margin-top:18px;padding:16px;border:1px solid var(--ln);border-radius:14px';
   box.innerHTML='<h3>⚙️ Cài đặt trận đấu</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px"><label>Môn học<select id="psubject" style="width:100%;padding:10px"><option value="all">Tất cả môn</option>'+SJ.map((v,i)=>'<option value="'+i+'">'+pEsc(v[0])+'</option>').join('')+'</select></label><label>Số câu<select id="pcount" style="width:100%;padding:10px"><option>5</option><option>10</option><option>15</option><option>20</option><option>30</option></select></label><label>Giây mỗi câu<select id="pseconds" style="width:100%;padding:10px"><option>10</option><option>15</option><option>20</option><option>30</option><option>45</option><option>60</option><option>90</option></select></label></div><p class="mu">Thiết lập được đồng bộ cho tất cả người chơi.</p>';
   card.appendChild(box);
   const sub=box.querySelector('#psubject'),count=box.querySelector('#pcount'),seconds=box.querySelector('#pseconds');
   sub.value=String(PARTY.subject==null?'all':PARTY.subject);count.value=String(cfg.count||10);seconds.value=String(cfg.seconds||20);
   [sub,count,seconds].forEach(el=>el.addEventListener('change',()=>{if(el===sub)PARTY.subject=sub.value;PARTY.settings={count:+count.value,seconds:+seconds.value}}));
  }
 };
 partyLaunch=async function(){
  if(!PARTY||!PARTY.host||PARTY.state!=='lobby')return;
  const cfg=PARTY.settings||(PARTY.settings={count:10,seconds:20}),subject=PARTY.subject==null?'all':PARTY.subject;
  const n=partyMembers().length,m=PARTY.mode||'duel';
  if(m==='duel'&&n!==2)return alert('Chế độ 1v1 cần đúng 2 người.');
  if(m==='teams'&&n!==4)return alert('Chế độ 2v2 cần đúng 4 người.');
  if(m==='ffa'&&(n<2||n>6))return alert('Tự do cần từ 2 đến 6 người.');
  const seed=Math.floor(Math.random()*2000000000)+1;
  if(partyQuestions(seed,subject).length<cfg.count)return alert('Môn này chưa đủ câu. Hãy chọn Tất cả môn hoặc giảm số câu.');
  try{await PARTY.room.emit('party',{type:'start',seed,mode:m,subject,settings:cfg});partyStart(seed,m,subject,cfg)}
  catch(err){alert('Không gửi được lệnh bắt đầu: '+err.message)}
 };
 const baseMenu=partyMenu;
 partyMenu=function(){
  baseMenu();if(!ON.ready)return;
  const card=app.querySelector('.c');if(!card)return;
  const box=document.createElement('section');box.style.cssText='margin-top:18px;padding:16px;border:1px solid var(--ln);border-radius:14px';
  const read=()=>{try{return JSON.parse(localStorage.getItem('rpgFriends')||'[]')}catch(e){return[]}};
  const draw=()=>{
   const fs=read();
   box.innerHTML='<h3>👥 Bạn bè</h3><p class="mu">Mã bạn bè của bạn: <b>'+pEsc(ON.uid||'')+'</b> <button id="copy-fcode">Sao chép</button></p><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="friend-code" maxlength="40" placeholder="Nhập mã bạn bè" style="flex:1;min-width:180px;padding:10px"><button id="add-friend">Thêm bạn</button></div><div style="margin-top:10px">'+(fs.length?fs.map(f=>'<div class="row" style="justify-content:space-between"><span>🤝 '+pEsc(f)+'</span><button data-del="'+pEsc(f)+'">Xóa</button></div>').join(''):'<p class="mu">Chưa có bạn bè. Hãy chia sẻ mã của bạn.</p>')+'</div>';
   box.querySelector('#copy-fcode').onclick=()=>{if(navigator.clipboard)navigator.clipboard.writeText(ON.uid||'')};
   box.querySelector('#add-friend').onclick=()=>{const v=String(box.querySelector('#friend-code').value||'').trim();if(!/^[a-z0-9]{6,40}$/i.test(v)||v===ON.uid)return alert('Mã bạn bè không hợp lệ.');const a=read();if(a.includes(v))return alert('Đã có trong danh sách.');a.push(v);localStorage.setItem('rpgFriends',JSON.stringify(a));draw()};
   box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{localStorage.setItem('rpgFriends',JSON.stringify(read().filter(x=>x!==b.dataset.del)));draw()});
  };
  draw();card.appendChild(box);
 };
})();

/* Reliability patch: serialize room entry and refresh leaderboard after syncing this player. */
(function(){
 let enteringParty=false,rankViewSeq=0;
 const enter=partyEnter;
 partyEnter=async function(code,host){
  if(enteringParty)return;
  enteringParty=true;
  const btn=document.querySelector('#pcode')?.parentElement?.querySelector('button');
  if(btn){btn.disabled=true;btn.textContent='Đang vào phòng…'}
  try{if(PARTY)await partyLeave(true);await enter(code,host)}
  finally{enteringParty=false;if(btn&&btn.isConnected){btn.disabled=false;btn.textContent='Vào phòng'}}
 };
 partyLeave=async function(silent){
  const p=PARTY;if(!p)return;PARTY=null;
  try{clearInterval(p.timer);if(p.un)p.un();if(p.unP)p.unP();if(p.room)await p.room.leave()}
  catch(err){console.warn('Lỗi dọn phòng:',err)}
  if(!silent)partyMenu();
 };
 const baseLb=lbScr;
 lbScr=async function(){
  if(!ON.db)return onlineScr();
  const seq=++rankViewSeq;
  app.innerHTML=H()+'<button class=l onclick=onlineScr()>← Quay lại</button><div class=c><h2>🏆 Bảng xếp hạng online</h2><p id=lb class=mu>Đang đồng bộ và tải bảng xếp hạng…</p></div>';
  try{
   if(ON.uid)await pushRank();
   const snap=await ON.db.collection('rank').orderBy('rp','desc').limit(30).get();
   if(seq!==rankViewSeq)return;
   const el=document.querySelector('#lb');if(!el)return;
   const rows=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
   el.className='';
   el.innerHTML=rows.length?rows.map((x,i)=>{const t=tierR(+x.rp||0);return '<div class="row"><span>'+(['🥇','🥈','🥉'][i]||(i+1)+'.')+' '+esc(x.av||'🧙')+' <b>'+esc(x.nick||'Người chơi')+'</b>'+(x.id===ON.uid?' (bạn)':'')+'<br><small class=mu>Lv '+(+x.lv||1)+' · '+(+x.w||0)+'T/'+(+x.l||0)+'B · tháp '+(+x.tw||0)+'</small></span><b style="color:'+t[2]+'">'+t[0]+' · '+(+x.rp||0)+'</b></div>'}).join(''):'Chưa có ai trên bảng. Hãy là người đầu tiên!';
  }catch(err){if(seq===rankViewSeq){const el=document.querySelector('#lb');if(el)el.textContent='Không tải được bảng xếp hạng. Hãy thử lại sau.'}}
 };
})();

(function(){
 const baseEnter=partyEnter;
 partyEnter=async function(c,h){await baseEnter(c,h);if(!PARTY||PARTY.bu)return;PARTY.bu=PARTY.room.on('party',m=>{if(!PARTY)return;const d=m.data||{};if(d.type==='claim'&&PARTY.gameMode==='combat'&&d.turn===PARTY.i&&!PARTY.claim){PARTY.claim=d.attacker;if(m.isMe){const me=partyMembers().find(p=>p.isMe||p.by===ON.uid),targets=partyMembers().filter(p=>p.peer!==me.peer);const q=document.querySelector('.q');if(q){const box=document.createElement('div');box.innerHTML='<b>⚡ Chọn mục tiêu tấn công:</b>'+targets.map(p=>'<button data-id="'+p.peer+'">'+pEsc(p.presence.partyNick||'Người chơi')+'</button>').join('');q.after(box);box.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>PARTY.room.emit('party',{type:'hit',turn:PARTY.i,target:b.dataset.id,damage:20}))}}else{const q=document.querySelector('.q');if(q)q.insertAdjacentHTML('afterend','<p>Đối thủ trả lời nhanh hơn, đang chọn mục tiêu…</p>')}}if(d.type==='hit'&&PARTY.gameMode==='combat'&&d.turn===PARTY.i){const t=partyMembers().find(p=>p.peer===d.target);if(t){const hp=Math.max(0,(Number(t.presence.partyHp)||100)-d.damage);t.presence.partyHp=hp;if(t.isMe||t.by===ON.uid)PARTY.room.presence({partyHp:hp}).catch(()=>{})}PARTY.i++;PARTY.claim=null;PARTY.answered=false;if(PARTY.i<PARTY.qs.length)partyQuestion();else partyFinish()}})};
 const draw=partyLobbyDraw;
 partyLobbyDraw=function(){draw();if(!PARTY||PARTY.state!=='lobby'||!PARTY.host)return;const c=app.querySelector('.c');if(!c||c.querySelector('#room-settings'))return;const cfg=PARTY.settings||(PARTY.settings={count:10,seconds:20});const x=document.createElement('section');x.id='room-settings';x.style.cssText='margin-top:16px;padding:16px;border:1px solid #ccd;border-radius:14px';x.innerHTML='<h3>⚙️ Tùy chỉnh phòng</h3><label>Kiểu trận <select id=gm><option value=quiz>Chỉ trả lời câu hỏi</option><option value=combat>Trả lời rồi chiến đấu</option></select></label> <label>Số câu <select id=gc><option>5</option><option>10</option><option>15</option><option>20</option><option>30</option></select></label> <label>Giây/câu <select id=gt><option>10</option><option>15</option><option>20</option><option>30</option><option>45</option><option>60</option></select></label><p class=mu>Chiến đấu hiện dành cho Tự do (2–6 người); người đúng đầu tiên chọn mục tiêu gây 20 sát thương.</p>';c.appendChild(x);const gm=x.querySelector('#gm'),gc=x.querySelector('#gc'),gt=x.querySelector('#gt');gm.value=PARTY.gameMode||'quiz';gc.value=cfg.count;gt.value=cfg.seconds;[gm,gc,gt].forEach(z=>z.onchange=()=>{PARTY.gameMode=gm.value;PARTY.settings={count:+gc.value,seconds:+gt.value}})};
 partyLaunch=async function(){if(!PARTY||!PARTY.host)return;const n=partyMembers().length,m=PARTY.mode||'ffa',gm=PARTY.gameMode||'quiz',cfg=PARTY.settings||{count:10,seconds:20};if(m==='duel'&&n!==2)return alert('1v1 cần đúng 2 người');if(m==='teams'&&n!==4)return alert('2v2 cần đúng 4 người');if(m==='ffa'&&(n<2||n>6))return alert('Tự do cần 2–6 người');if(gm==='combat'&&m!=='ffa')return alert('Chế độ chiến đấu hiện chỉ chơi Tự do');const seed=Math.floor(Math.random()*2e9)+1,sub=PARTY.subject==null?'all':PARTY.subject,settings={count:cfg.count,seconds:cfg.seconds,gameMode:gm};await PARTY.room.emit('party',{type:'start',seed,mode:m,subject:sub,settings});partyStart(seed,m,sub,settings)};
 const start=partyStart;partyStart=function(seed,m,s,cfg){if(!PARTY)return;PARTY.gameMode=cfg&&cfg.gameMode||PARTY.gameMode||'quiz';PARTY.settings={count:+(cfg&&cfg.count)||10,seconds:+(cfg&&cfg.seconds)||20};PARTY.claim=null;PARTY.answered=false;partyMembers().forEach(p=>{p.presence.partyHp=100});start(seed,m,s,PARTY.settings)};
 const question=partyQuestion;partyQuestion=function(){if(!PARTY)return;PARTY.claim=null;PARTY.answered=false;question();if(PARTY.gameMode==='combat'){const p=document.querySelector('#pprogress');if(p)p.textContent='❤️ '+partyMembers().map(x=>(x.presence.partyNick||'Người chơi')+' '+(x.presence.partyHp??100)+' HP').join(' · ')}};
 const answer=partyAnswer;partyAnswer=function(v){if(!PARTY||PARTY.gameMode!=='combat')return answer(v);if(PARTY.answered||PARTY.claim)return;clearInterval(PARTY.timer);const q=PARTY.qs[PARTY.i],k=kd(q),ok=v!==null&&(k==='c'?v===q[4]:fz(v,q[4])>=1);PARTY.answered=true;if(ok){const me=partyMembers().find(p=>p.isMe||p.by===ON.uid);if(me)PARTY.room.emit('party',{type:'claim',turn:PARTY.i,attacker:me.peer})}const qel=document.querySelector('.q');if(qel)qel.insertAdjacentHTML('afterend',ok?'<p>Đúng! Đang xác nhận quyền tấn công…</p>':'<p>Chưa đúng, chờ người khác…</p>');document.querySelectorAll('.o,#panswer').forEach(b=>b.disabled=true)};
})();

/* Visual polish: layered fantasy-world backdrop without reducing card readability. */
(function(){
 if(document.getElementById('world-backdrop-polish'))return;
 const st=document.createElement('style');st.id='world-backdrop-polish';
 st.textContent=`
 body{background-color:var(--bg);background-image:radial-gradient(ellipse at 12% 8%,rgba(86,125,205,.16),transparent 38%),radial-gradient(ellipse at 88% 18%,rgba(40,160,133,.13),transparent 34%),radial-gradient(ellipse at 52% 100%,rgba(190,145,65,.12),transparent 42%),linear-gradient(145deg,rgba(255,255,255,.20),transparent 55%);background-attachment:fixed}
 body:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;opacity:.24;background-image:radial-gradient(circle at 1px 1px,rgba(95,113,157,.28) 1px,transparent 1.6px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent 85%)}
 .c{box-shadow:0 8px 26px rgba(36,52,91,.055);backdrop-filter:blur(5px)}
 .top{position:relative}
 button,.o{transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
 button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 5px 14px rgba(31,65,110,.10)}
 @media(prefers-reduced-motion:reduce){button,.o{transition:none}}
 @media(prefers-color-scheme:dark){body{background-image:radial-gradient(ellipse at 12% 8%,rgba(74,112,210,.20),transparent 38%),radial-gradient(ellipse at 88% 18%,rgba(30,140,118,.16),transparent 34%),radial-gradient(ellipse at 52% 100%,rgba(175,126,47,.10),transparent 42%)}body:before{opacity:.12}}
 :root[data-theme=dark] body{background-image:radial-gradient(ellipse at 12% 8%,rgba(74,112,210,.20),transparent 38%),radial-gradient(ellipse at 88% 18%,rgba(30,140,118,.16),transparent 34%),radial-gradient(ellipse at 52% 100%,rgba(175,126,47,.10),transparent 42%)}
 `;
 document.head.appendChild(st);
})();


/* Room SDK compatibility: peers may be a method, array, Map, or object depending on host SDK. */
(function(){
  function partyRoomPeerList(room){
    if(!room)return [];
    try{
      const raw=room.peers;
      const value=typeof raw==='function'?raw.call(room):raw;
      if(Array.isArray(value))return value;
      if(value&&typeof value.values==='function')return Array.from(value.values());
      if(value&&typeof value==='object')return Object.values(value);
    }catch(err){console.warn('Không đọc được danh sách người trong phòng:',err)}
    return [];
  }
  partyMembers=function(){return PARTY?partyRoomPeerList(PARTY.room):[]};
})();

/* ===== WORLD UI: responsive sidebar navigation ===== */
(function(){
 if(document.getElementById('world-sidebar'))return;
 const st=document.createElement('style');st.id='world-sidebar-style';
 st.textContent=`
 :root{--nav-w:246px}
 body{min-height:100vh;background-color:var(--bg);background-image:radial-gradient(ellipse at 75% 0%,rgba(53,164,153,.19),transparent 36%),radial-gradient(ellipse at 12% 78%,rgba(73,119,191,.14),transparent 42%),linear-gradient(135deg,rgba(255,255,255,.3),transparent 55%);background-attachment:fixed}
 body:after{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;opacity:.13;background-image:linear-gradient(30deg,transparent 48%,rgba(67,128,139,.2) 49%,transparent 50%),linear-gradient(150deg,transparent 48%,rgba(67,128,139,.14) 49%,transparent 50%);background-size:56px 56px}
 #world-sidebar{position:fixed;z-index:50;inset:0 auto 0 0;width:var(--nav-w);padding:20px 14px 16px;display:flex;flex-direction:column;gap:13px;background:linear-gradient(165deg,#6fa9ae,#79b5b5 48%,#5d999f);color:#f4ffff;box-shadow:8px 0 34px rgba(16,62,69,.18);overflow-y:auto}
 #world-sidebar .ws-brand{display:flex;align-items:center;gap:10px;padding:5px 8px 18px;border-bottom:1px solid #ffffff38;color:#fff}
 #world-sidebar .ws-mark{width:38px;height:38px;border-radius:13px;display:grid;place-items:center;background:linear-gradient(145deg,#fff8d8,#f1c96c);color:#24565b;font-size:22px;box-shadow:0 4px 12px #244f5538}
 #world-sidebar .ws-brand b{font:700 18px/1.08 Georgia,serif}
 #world-sidebar .ws-brand small{display:block;color:#e2f7f4;font:11px system-ui;letter-spacing:1.4px;text-transform:uppercase;margin-top:4px}
 #world-sidebar .ws-group{display:grid;gap:5px}
 #world-sidebar .ws-label{padding:8px 12px 3px;color:#e0f4f1a8;font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase}
 #world-sidebar button{font:600 15px system-ui;display:flex;align-items:center;gap:13px;width:100%;min-height:45px;margin:0;padding:8px 12px;border:1px solid transparent;border-radius:12px;background:transparent;color:#f5ffff;text-align:left;transition:background .16s,transform .16s}
 #world-sidebar button:hover{background:#ffffff20;border-color:#ffffff25;transform:translateX(2px);box-shadow:none}
 #world-sidebar button.active{background:#f4ffff;color:#285e65;border-color:#fff;box-shadow:0 5px 14px #214d5426}
 #world-sidebar .ws-ico{width:27px;flex:0 0 27px;text-align:center;font-size:21px}
 #world-sidebar .ws-search{display:flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid #ffffff50;border-radius:12px;background:#ffffff18}
 #world-sidebar .ws-search input{width:100%;min-width:0;padding:5px 0;border:0;background:transparent;color:white;font-size:13px}
 #world-sidebar .ws-search input::placeholder{color:#e4f5f2}
 #world-sidebar .ws-profile{margin-top:auto;padding:12px;border:1px solid #ffffff45;border-radius:15px;background:#ffffff18;display:flex;align-items:center;gap:10px}
 #world-sidebar .ws-avatar{width:39px;height:39px;display:grid;place-items:center;border-radius:12px;background:#f4ffff;color:#245b62;font-size:23px}
 #world-sidebar .ws-player{min-width:0;flex:1}
 #world-sidebar .ws-player b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
 #world-sidebar .ws-player small{display:block;color:#e0f4f1;font-size:11px}
 #world-sidebar .ws-coins{font-size:11px;color:#fff3c8;white-space:nowrap}
 #app.w{width:auto;max-width:900px;margin:0 auto 0 calc(var(--nav-w) + max(22px,(100vw - var(--nav-w) - 980px)/2));padding:20px 24px 42px}
 #app .top{padding:10px 4px 16px;margin-bottom:10px;border-bottom:1px solid color-mix(in srgb,var(--ln) 65%,transparent)}
 #app .c{border-radius:18px;padding:18px;margin:14px 0;box-shadow:0 12px 34px rgba(31,65,91,.075);backdrop-filter:blur(8px)}
 #app button{border-radius:11px}
 @media(max-width:980px){:root{--nav-w:76px}#world-sidebar{padding:16px 9px}#world-sidebar .ws-brand{justify-content:center;padding:4px 0 16px}#world-sidebar .ws-brand b,#world-sidebar .ws-brand small,#world-sidebar .ws-label,#world-sidebar .ws-text,#world-sidebar .ws-search input,#world-sidebar .ws-player,#world-sidebar .ws-coins{display:none}#world-sidebar .ws-search{justify-content:center;padding:9px}#world-sidebar button{justify-content:center;padding:8px 4px}#world-sidebar .ws-ico{font-size:23px}#world-sidebar .ws-profile{justify-content:center;padding:8px 3px}#app.w{margin-left:calc(var(--nav-w) + 16px);padding:16px}}
 @media(max-width:620px){#world-sidebar [data-go="towerScr"],#world-sidebar [data-go="forge"],#world-sidebar [data-go="shop"],#world-sidebar [data-go="lbScr"]{display:none}:root{--nav-w:0px}#world-sidebar{inset:auto 0 0;width:auto;height:68px;padding:6px 8px calc(6px + env(safe-area-inset-bottom));flex-direction:row;align-items:center;justify-content:space-around;gap:4px;overflow:visible;border-radius:18px 18px 0 0;box-shadow:0 -6px 24px #1a59612b}#world-sidebar .ws-brand,#world-sidebar .ws-label,#world-sidebar .ws-search,#world-sidebar .ws-profile{display:none}#world-sidebar .ws-group{display:contents}#world-sidebar button{width:auto;min-width:0;min-height:48px;flex:1;flex-direction:column;justify-content:center;gap:0;padding:3px 1px;font-size:9px}#world-sidebar .ws-ico{width:auto;flex:auto;font-size:20px;line-height:1.15}#world-sidebar .ws-text{display:block;font-size:9px;white-space:nowrap}#app.w{margin:0;padding:12px 12px calc(84px + env(safe-area-inset-bottom));max-width:100%}#app .top{font-size:13px}#app .c{padding:15px}}
 @media(prefers-reduced-motion:reduce){#world-sidebar button{transition:none}}
 `;
 document.head.appendChild(st);
 const nav=document.createElement('aside');nav.id='world-sidebar';nav.setAttribute('aria-label','Điều hướng chính');
 nav.innerHTML=`
 <div class="ws-brand"><span class="ws-mark">⚔</span><div><b>Đấu Trường<br>Tri Thức</b><small>Knowledge RPG</small></div></div>
 <div class="ws-group"><div class="ws-label">Khám phá</div>
 <button data-go="home" class="active"><span class="ws-ico">🏠</span><span class="ws-text">Trang chủ</span></button>
 <button data-go="map"><span class="ws-ico">🗺️</span><span class="ws-text">Phiêu lưu</span></button>
 <button data-go="endSel"><span class="ws-ico">🧩</span><span class="ws-text">Câu đố</span></button>
 <button data-go="towerScr"><span class="ws-ico">🎓</span><span class="ws-text">Tháp tri thức</span></button></div>
 <div class="ws-group"><div class="ws-label">Nhân vật</div>
 <button data-go="char"><span class="ws-ico">🧙</span><span class="ws-text">Nhân vật</span></button>
 <button data-go="forge"><span class="ws-ico">⚒️</span><span class="ws-text">Đào tạo & rèn đồ</span></button>
 <button data-go="shop"><span class="ws-ico">💎</span><span class="ws-text">Cửa hàng</span></button></div>
 <div class="ws-group"><div class="ws-label">Cộng đồng</div>
 <button data-go="partyMenu"><span class="ws-ico">👥</span><span class="ws-text">Đấu online</span></button>
 <button data-go="lbScr"><span class="ws-ico">🏆</span><span class="ws-text">Bảng xếp hạng</span></button></div>
 <label class="ws-search"><span>⌕</span><input id="ws-filter" type="search" placeholder="Tìm nhanh…" aria-label="Tìm nhanh mục điều hướng"></label>
 <div class="ws-profile"><span class="ws-avatar" id="ws-avatar">🧙</span><div class="ws-player"><b id="ws-name">Nhà thám hiểm</b><small id="ws-level">Lv 1 · Sẵn sàng khám phá</small></div><span class="ws-coins" id="ws-gold">🪙 0</span></div>`;
 document.body.appendChild(nav);
 const actions={home,map,endSel,towerScr,char,forge,shop,partyMenu,lbScr};
 nav.querySelectorAll('[data-go]').forEach(btn=>btn.addEventListener('click',()=>{const fn=actions[btn.dataset.go];if(typeof fn!=='function')return;nav.querySelectorAll('[data-go]').forEach(x=>x.classList.toggle('active',x===btn));try{fn()}catch(err){console.error('Điều hướng lỗi:',err)}}));
 nav.querySelector('#ws-filter').addEventListener('input',e=>{const q=e.target.value.trim().toLocaleLowerCase('vi');nav.querySelectorAll('[data-go]').forEach(b=>b.hidden=!!q&&!b.textContent.toLocaleLowerCase('vi').includes(q))});
 const sync=()=>{try{if(typeof S==='undefined'||!S)return;nav.querySelector('#ws-avatar').textContent=S.av||'🧙';nav.querySelector('#ws-name').textContent=S.nm||'Nhà thám hiểm';nav.querySelector('#ws-level').textContent='Lv '+(S.lv||1)+' · Đang phiêu lưu';nav.querySelector('#ws-gold').textContent='🪙 '+(S.gold||0)}catch(e){}};
 sync();setInterval(sync,1800);
})();

const queueAvatarStyle=document.createElement('style');queueAvatarStyle.textContent='.qf-avatar{width:58px;height:58px;display:grid;place-items:center;overflow:hidden;border-radius:50%;background:#26364f;border:2px solid #d6b66d;font-size:30px}.qf-photo{width:100%;height:100%;display:block;object-fit:cover;border-radius:50%}';document.head.appendChild(queueAvatarStyle);
/* ===== PLAYER APPEARANCE & MOTION SETTINGS ===== */
(function(){
 if(document.getElementById('world-settings-launch'))return;
 const KEY='dtnt-ui-settings-v1';
 const defaults={theme:'light',accent:'teal',background:'aurora',motion:'full',sidebar:'wide'};
 let cfg={...defaults};
 try{cfg={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
 const root=document.documentElement;
 const palettes={teal:['#6fa9ae','#79b5b5','#285e65'],blue:['#547cae','#7198c4','#244e80'],violet:['#786ba8','#9b8bc2','#514477'],rose:['#b87582','#d4979f','#884957'],amber:['#a98750','#c5a66e','#765a2e']};
 function apply(){
  root.dataset.theme=cfg.theme;
  root.dataset.motion=cfg.motion;
  root.dataset.background=cfg.background;
  document.body.dataset.bg=cfg.background;
  root.style.setProperty('--nav-a',palettes[cfg.accent][0]);
  root.style.setProperty('--nav-b',palettes[cfg.accent][1]);
  root.style.setProperty('--nav-ink',palettes[cfg.accent][2]);
  document.body.classList.toggle('ui-motion-off',cfg.motion==='off');
  document.body.classList.toggle('ui-motion-soft',cfg.motion==='soft');
  const nav=document.getElementById('world-sidebar');
  if(nav)nav.classList.toggle('ws-collapsed',cfg.sidebar==='compact');
  try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}
 }
 const st=document.createElement('style');st.id='world-settings-style';st.textContent=`
 #world-sidebar{background:linear-gradient(165deg,var(--nav-a,#6fa9ae),var(--nav-b,#79b5b5) 48%,var(--nav-ink,#285e65))}
 #world-sidebar.ws-collapsed{width:76px;padding-left:9px;padding-right:9px}
 #world-sidebar.ws-collapsed .ws-brand{justify-content:center}
 #world-sidebar.ws-collapsed .ws-brand div,#world-sidebar.ws-collapsed .ws-label,#world-sidebar.ws-collapsed .ws-text,#world-sidebar.ws-collapsed .ws-player,#world-sidebar.ws-collapsed .ws-coins,#world-sidebar.ws-collapsed .ws-search input{display:none}
 #world-sidebar.ws-collapsed button{justify-content:center;padding-left:4px;padding-right:4px}
 #app.w:has(~ #world-sidebar.ws-collapsed){margin-left:96px}
 body[data-bg="none"]{background-image:none!important}
 body[data-bg="aurora"]{background-image:radial-gradient(ellipse at 75% 0%,rgba(53,164,153,.2),transparent 36%),radial-gradient(ellipse at 12% 78%,rgba(73,119,191,.16),transparent 42%),linear-gradient(135deg,rgba(255,255,255,.3),transparent 55%)}
 body[data-bg="sunset"]{background-image:radial-gradient(ellipse at 80% 0%,rgba(239,153,106,.25),transparent 38%),radial-gradient(ellipse at 10% 85%,rgba(155,118,193,.2),transparent 42%),linear-gradient(135deg,rgba(255,231,206,.3),transparent 55%)}
 body[data-bg="forest"]{background-image:radial-gradient(ellipse at 80% 0%,rgba(53,160,117,.23),transparent 38%),radial-gradient(ellipse at 10% 85%,rgba(97,137,102,.2),transparent 42%),linear-gradient(135deg,rgba(218,241,220,.3),transparent 55%)}
 body.ui-motion-off *,body.ui-motion-off *:before,body.ui-motion-off *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
 body.ui-motion-soft *{animation-duration:1.7s!important;transition-duration:.18s!important}
 body.ui-motion-soft .e,body.ui-motion-soft .ep{animation-duration:3.5s!important}
 @keyframes screenRise{from{opacity:0;transform:translateY(12px) scale(.99);filter:blur(2px)}to{opacity:1;transform:none;filter:none}}
 @keyframes navPulse{0%{box-shadow:0 0 0 0 rgba(255,255,255,.38)}100%{box-shadow:0 0 0 9px transparent}}
 @keyframes buttonTap{0%{transform:scale(1)}45%{transform:scale(.96)}100%{transform:scale(1)}}
 #app.ui-screen-enter>.c,#app.ui-screen-enter>.top{animation:screenRise .38s cubic-bezier(.2,.8,.2,1) both}
 #world-sidebar button.active{animation:navPulse .55s ease-out}
 #app button:active{animation:buttonTap .18s ease-out}
 #world-settings-launch{margin-top:4px!important;border-top:1px solid #ffffff35!important;padding-top:12px!important}
 #ui-settings-shade{position:fixed;z-index:1000;inset:0;display:grid;place-items:center;padding:18px;background:rgba(10,26,38,.48);backdrop-filter:blur(7px);animation:screenRise .2s ease-out}
 #ui-settings-panel{width:min(520px,100%);max-height:min(88vh,760px);overflow:auto;padding:22px;border:1px solid rgba(255,255,255,.55);border-radius:22px;background:var(--bg,#fff);color:var(--tx,#172033);box-shadow:0 24px 80px #071b2b55}
 #ui-settings-panel h2{margin:0 0 5px;font-size:24px}
 #ui-settings-panel .ui-sub{opacity:.7;margin:0 0 18px;font-size:13px}
 #ui-settings-panel .ui-setting{padding:13px 0;border-top:1px solid var(--ln,#ddd);display:grid;grid-template-columns:1fr minmax(145px,190px);align-items:center;gap:12px}
 #ui-settings-panel .ui-setting b{display:block;font-size:14px}
 #ui-settings-panel .ui-setting small{display:block;opacity:.65;font-size:11px;margin-top:3px}
 #ui-settings-panel select{width:100%;padding:9px;border-radius:10px;border:1px solid var(--ln,#ccc);background:var(--bg,#fff);color:var(--tx,inherit)}
 #ui-settings-panel .ui-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
 #ui-settings-panel button{padding:9px 14px;border-radius:10px;border:1px solid var(--ln,#ccc);background:var(--bg,#fff);color:inherit}
 #ui-settings-panel button.primary{background:var(--ac,#397d82);color:white;border-color:transparent}
 @media(max-width:620px){#ui-settings-panel{padding:17px}#ui-settings-panel .ui-setting{grid-template-columns:1fr}#world-sidebar.ws-collapsed{width:auto}}
 @media(prefers-reduced-motion:reduce){#app.ui-screen-enter>.c,#app.ui-screen-enter>.top,#ui-settings-shade{animation:none!important}#world-sidebar button.active{animation:none!important}}
 `;
 document.head.appendChild(st);
 const nav=document.getElementById('world-sidebar');
 if(nav){
  const btn=document.createElement('button');btn.id='world-settings-launch';btn.innerHTML='<span class="ws-ico">⚙️</span><span class="ws-text">Tùy chỉnh giao diện</span>';btn.addEventListener('click',openSettings);nav.appendChild(btn);
 }
 function openSettings(){
  if(document.getElementById('ui-settings-shade'))return;
  const shade=document.createElement('div');shade.id='ui-settings-shade';
  shade.innerHTML=`<section id="ui-settings-panel" role="dialog" aria-modal="true" aria-labelledby="ui-settings-title">
   <h2 id="ui-settings-title">⚙️ Tùy chỉnh giao diện</h2><p class="ui-sub">Chọn phong cách hiển thị và chuyển động bạn thích. Thiết lập được lưu trên thiết bị này.</p>
   <div class="ui-setting"><div><b>Chủ đề</b><small>Sáng hoặc tối</small></div><select data-k="theme"><option value="light">Sáng</option><option value="dark">Tối</option></select></div>
   <div class="ui-setting"><div><b>Màu thanh công cụ</b><small>Đổi màu sidebar</small></div><select data-k="accent"><option value="teal">Xanh ngọc</option><option value="blue">Xanh đại dương</option><option value="violet">Tím huyền bí</option><option value="rose">Hồng hoàng hôn</option><option value="amber">Vàng cổ điển</option></select></div>
   <div class="ui-setting"><div><b>Hình nền</b><small>Không khí của thế giới game</small></div><select data-k="background"><option value="aurora">Cực quang</option><option value="sunset">Hoàng hôn</option><option value="forest">Rừng xanh</option><option value="none">Tối giản</option></select></div>
   <div class="ui-setting"><div><b>Hiệu ứng chuyển động</b><small>Tắt, nhẹ hoặc đầy đủ</small></div><select data-k="motion"><option value="full">Đầy đủ</option><option value="soft">Nhẹ nhàng</option><option value="off">Tắt animation</option></select></div>
   <div class="ui-setting"><div><b>Thanh công cụ</b><small>Rộng đầy đủ hoặc thu gọn</small></div><select data-k="sidebar"><option value="wide">Đầy đủ</option><option value="compact">Thu gọn</option></select></div>
   <div class="ui-actions"><button data-reset>Đặt lại</button><button data-close>Đóng</button><button class="primary" data-save>Lưu cài đặt</button></div>
  </section>`;
  document.body.appendChild(shade);
  shade.querySelectorAll('[data-k]').forEach(el=>el.value=cfg[el.dataset.k]);
  shade.addEventListener('click',e=>{if(e.target===shade)shade.remove()});
  shade.querySelector('[data-close]').onclick=()=>shade.remove();
  shade.querySelector('[data-reset]').onclick=()=>{cfg={...defaults};shade.querySelectorAll('[data-k]').forEach(el=>el.value=cfg[el.dataset.k]);apply()};
  shade.querySelector('[data-save]').onclick=()=>{shade.querySelectorAll('[data-k]').forEach(el=>cfg[el.dataset.k]=el.value);apply();shade.remove()};
 }
 apply();
 const app=document.getElementById('app');
 if(app){
  const screenKey=()=>{const first=app.firstElementChild;const heading=app.querySelector('h1,h2');return (first?first.tagName+'.'+first.className:'empty')+'|'+(heading?heading.textContent.trim().slice(0,70):'')};
  let previous=screenKey();
  const enter=()=>{if(cfg.motion==='off'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;app.classList.remove('ui-screen-enter');void app.offsetWidth;app.classList.add('ui-screen-enter')};
  const observer=new MutationObserver(()=>{const next=screenKey();if(next!==previous){previous=next;enter()}});
  observer.observe(app,{childList:true,subtree:false});
  enter();
 }
})();

/* ===== HAMBURGER NAV + ACTIVE PROFILE ===== */
(function(){
 const nav=document.getElementById('world-sidebar');
 if(!nav)return;
 const style=document.createElement('style');
 style.id='world-hamburger-style';
 style.textContent=`
  :root{--nav-w:0px}
  #world-sidebar{width:min(286px,86vw);inset:0 auto 0 0;padding:18px 14px 16px;transform:translateX(-110%);transition:transform .24s cubic-bezier(.2,.8,.2,1);z-index:1201;border-radius:0 20px 20px 0}
  #world-sidebar.ws-open{transform:translateX(0);box-shadow:12px 0 44px #102f3d55}
  #world-sidebar .ws-brand{padding-top:48px}
  #world-sidebar .ws-profile{margin-top:auto;flex-wrap:wrap}
  #world-sidebar .ws-profile .ws-player{flex:1}
  #world-sidebar .ws-switch{margin-left:auto;width:auto;min-height:27px;padding:4px 9px;border:1px solid #ffffff75;border-radius:8px;background:#ffffff20;color:white;font:600 11px system-ui}
  #world-sidebar .ws-switch:hover{background:#ffffff38;transform:none}
  #world-menu-toggle{position:fixed;z-index:1202;top:16px;left:16px;width:46px;height:46px;border:1px solid #ffffffaa;border-radius:14px;background:linear-gradient(145deg,var(--nav-a,#6fa9ae),var(--nav-ink,#285e65));color:white;box-shadow:0 6px 20px #173d4540;display:grid;place-items:center;font:28px/1 Arial;cursor:pointer;transition:transform .18s}
  #world-menu-toggle:hover{transform:translateY(-2px)}
  #world-menu-shade{position:fixed;z-index:1200;inset:0;background:#071b2b70;backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .2s}
  #world-menu-shade.ws-visible{opacity:1;pointer-events:auto}
  #app.w{margin:0 auto!important;padding:78px 24px 42px!important;max-width:980px}
  #app.w:has(~ #world-sidebar){margin-left:auto!important}
  @media(max-width:980px){#app.w{margin:0 auto!important;padding:76px 18px 36px!important}}
  @media(max-width:620px){
   #world-sidebar{inset:0 auto 0 0;width:min(300px,88vw);height:100dvh;flex-direction:column;align-items:stretch;justify-content:flex-start;border-radius:0 20px 20px 0;padding:18px 14px 16px}
   #world-sidebar .ws-brand{display:flex}
   #world-sidebar .ws-label,#world-sidebar .ws-search,#world-sidebar .ws-profile{display:flex}
   #world-sidebar .ws-group{display:grid}
   #world-sidebar button{width:100%;min-height:45px;flex-direction:row;justify-content:flex-start;gap:13px;padding:8px 12px;font-size:15px}
   #world-sidebar .ws-ico{width:27px;flex:0 0 27px;font-size:21px}
   #world-sidebar .ws-text{display:block;font-size:15px}
   #world-sidebar .ws-player,#world-sidebar .ws-coins{display:block}
   #app.w{margin:0!important;padding:76px 12px calc(24px + env(safe-area-inset-bottom))!important;max-width:100%}
  }
  @media(prefers-reduced-motion:reduce){#world-sidebar,#world-menu-shade,#world-menu-toggle{transition:none}}
 `;
 document.head.appendChild(style);
 const shade=document.createElement('div');shade.id='world-menu-shade';document.body.appendChild(shade);
 const toggle=document.createElement('button');toggle.id='world-menu-toggle';toggle.type='button';toggle.setAttribute('aria-label','Mở menu');toggle.setAttribute('aria-expanded','false');toggle.innerHTML='<span aria-hidden="true">☰</span>';document.body.appendChild(toggle);
 function close(){nav.classList.remove('ws-open');shade.classList.remove('ws-visible');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Mở menu');toggle.innerHTML='<span aria-hidden="true">☰</span>'}
 function open(){nav.classList.add('ws-open');shade.classList.add('ws-visible');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Đóng menu');toggle.innerHTML='<span aria-hidden="true">×</span>'}
 toggle.addEventListener('click',()=>nav.classList.contains('ws-open')?close():open());
 shade.addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 nav.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',close));
 const profile=nav.querySelector('.ws-profile');
 if(profile&&!profile.querySelector('.ws-switch')){
  const btn=document.createElement('button');btn.className='ws-switch';btn.type='button';btn.textContent='Đổi hồ sơ';btn.title='Chọn hồ sơ đang đăng nhập';
  btn.addEventListener('click',()=>{close();if(typeof profSel==='function')profSel()});
  profile.appendChild(btn);
 }
 function syncActiveProfile(){
  try{
   if(typeof S==='undefined'||!S)return;
   nav.querySelector('#ws-avatar').textContent=S.av||'🧙';
   nav.querySelector('#ws-name').textContent=S.nm||'Nhà thám hiểm';
   nav.querySelector('#ws-level').textContent='Hồ sơ đang đăng nhập · Lv '+(S.lv||1);
   nav.querySelector('#ws-gold').textContent='🪙 '+(S.gold||0);
  }catch(e){}
 }
 syncActiveProfile();setInterval(syncActiveProfile,1000);
})();

/* ===== MOBILE UI + AMBIENT WORLD + GAME HOME ===== */
(function(){
 const style=document.createElement('style');style.id='mobile-world-polish';
 style.textContent=`
  body{overflow-x:hidden}
  body:before{content:"";position:fixed;inset:-18%;z-index:-1;pointer-events:none;opacity:.55;background:
   radial-gradient(circle at 18% 25%,rgba(95,211,198,.17) 0 2px,transparent 3px),
   radial-gradient(circle at 78% 38%,rgba(129,159,255,.17) 0 2px,transparent 3px),
   radial-gradient(circle at 54% 82%,rgba(255,201,122,.14) 0 2px,transparent 3px);
   background-size:190px 190px,240px 240px,280px 280px;animation:worldDrift 34s linear infinite}
  body:after{animation:worldGlow 18s ease-in-out infinite alternate}
  @keyframes worldDrift{from{transform:translate3d(0,0,0) rotate(0)}to{transform:translate3d(3%,2%,0) rotate(5deg)}}
  @keyframes worldGlow{0%{opacity:.08;transform:translateX(-1%)}100%{opacity:.2;transform:translateX(1%)}}
  #app.w{width:min(100%,1040px)}
  .game-home-player{display:flex;align-items:center;gap:17px;position:relative;z-index:1;margin-bottom:13px}
  .game-home-avatar{width:76px;height:76px;flex:0 0 76px;display:grid;place-items:center;overflow:hidden;border-radius:23px;border:2px solid #f3d28a;background:linear-gradient(145deg,#ffffff28,#ffffff0a);font-size:43px;box-shadow:0 8px 26px #06192e55,inset 0 1px #ffffff55}
  .game-home-avatar img{width:100%;height:100%;object-fit:cover}
  .game-home-player h1{margin:6px 0;font-size:clamp(23px,4.5vw,38px)}
  .game-home-player>div:last-child>small{color:#f6dca8;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
  .game-home-hero{border:1px solid #d9bd7c66;background:radial-gradient(ellipse at 88% 8%,#e9c77b28,transparent 35%),linear-gradient(125deg,#0d1b33f5,#1c4960f2 55%,#385b58f2)!important;box-shadow:0 20px 55px #07182b44,inset 0 1px #ffffff30!important}
  .game-home-hero:before{border-color:#f3d38b55;box-shadow:0 0 0 24px #f3d38b0c,0 0 0 50px #f3d38b08}
  .game-home-section{border:1px solid color-mix(in srgb,var(--ln) 72%,#c7a15b);background:linear-gradient(155deg,var(--pn),color-mix(in srgb,var(--pn) 92%,#d9b86b));box-shadow:0 12px 30px #12284412}
  .game-home-section h2{display:flex;align-items:center;gap:9px;letter-spacing:.01em}
  .game-home-actions button{position:relative;overflow:hidden;border:1px solid color-mix(in srgb,var(--ln) 65%,#c9a45e)!important;background:linear-gradient(145deg,var(--pn),color-mix(in srgb,var(--pn) 92%,#b99b61))!important;box-shadow:0 8px 18px #12284410,inset 0 1px #ffffff70!important;transition:transform .2s,box-shadow .2s,border-color .2s!important}
  .game-home-actions button:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:linear-gradient(#e8cb86,#8a70b8);opacity:.8}
  .game-home-actions button:hover{transform:translateY(-3px);border-color:#d5ae62!important;box-shadow:0 13px 25px #12284420,0 0 0 2px #d5ae6220!important}
  .game-home-actions button .g-ico{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:linear-gradient(145deg,#d8bb7540,#8776aa24);border:1px solid #c7a15b45}
  .game-home-stats div{border-color:#e5d2a04d;background:linear-gradient(145deg,#ffffff1b,#ffffff09)}
  .game-home-stats b{font-variant-numeric:tabular-nums}
  .skill-tab-shortcut,.daily-home-card{border:1px solid #d8b66d88!important;box-shadow:0 10px 26px #10243c18!important}
  @media(max-width:620px){.game-home-player{gap:12px}.game-home-avatar{width:62px;height:62px;flex-basis:62px;border-radius:18px;font-size:35px}.game-home-player h1{font-size:24px}}
  .game-home-hero{position:relative;isolation:isolate;overflow:hidden;padding:clamp(20px,5vw,38px);border-radius:24px;background:linear-gradient(125deg,#142c48ee,#22566aeb 58%,#397e78e8);color:#f4ffff;box-shadow:0 18px 50px #18384a30;margin:8px 0 16px}
  .game-home-hero:before{content:"";position:absolute;z-index:-1;width:240px;height:240px;right:-65px;top:-90px;border-radius:50%;border:1px solid #ffffff30;box-shadow:0 0 0 24px #ffffff09,0 0 0 50px #ffffff07;animation:heroOrbit 14s linear infinite}
  .game-home-hero:after{content:"✦";position:absolute;right:22%;top:22%;font-size:22px;color:#ffe5a2;opacity:.8;animation:starFloat 4s ease-in-out infinite}
  @keyframes heroOrbit{to{transform:rotate(360deg)}}
  @keyframes starFloat{50%{transform:translateY(-12px) rotate(35deg);opacity:1}}
  .game-home-hero h1{font-size:clamp(27px,5vw,42px);line-height:1.08;margin:8px 0 12px;max-width:650px}
  .game-home-hero p{max-width:650px;line-height:1.6;color:#e0f1f3;margin:0 0 18px}
  .game-home-kicker{font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#b7e6dc}
  .game-home-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px;margin:14px 0}
  .game-home-actions button{min-height:82px;border-radius:17px!important;padding:14px!important;text-align:left!important;display:flex!important;align-items:center;gap:12px;white-space:normal;box-shadow:0 7px 18px #152c3b12}
  .game-home-actions button .g-ico{font-size:26px;flex:0 0 34px}
  .game-home-actions button b{display:block;font-size:15px}
  .game-home-actions button small{display:block;font-size:11px;font-weight:400;opacity:.72;margin-top:4px}
  .game-home-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:16px}
  .game-home-stats div{padding:10px;border:1px solid #ffffff24;border-radius:13px;background:#ffffff0d}
  .game-home-stats b{display:block;font-size:19px}.game-home-stats small{font-size:10px;color:#d1e8e8}
  .game-home-section{margin:14px 0;padding:17px;border:1px solid var(--ln);border-radius:19px;background:var(--pn);box-shadow:0 8px 24px #142b3b0b}
  .game-home-section h2{font-size:18px;margin:0 0 10px}
  #world-settings-launch{touch-action:manipulation}
  #ui-settings-shade{padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));overflow:auto;place-items:center}
  #ui-settings-panel{width:min(520px,100%);max-height:calc(100dvh - 24px);padding:clamp(15px,4vw,22px);border-radius:20px}
  #ui-settings-panel .ui-setting{grid-template-columns:minmax(0,1fr) minmax(120px,180px)}
  #ui-settings-panel select{min-height:42px;font-size:14px}
  #ui-settings-panel .ui-actions{position:sticky;bottom:-1px;padding:10px 0 max(2px,env(safe-area-inset-bottom));background:var(--bg,#fff);flex-wrap:wrap}
  #ui-settings-panel button{min-height:42px;touch-action:manipulation}
  #world-menu-toggle{top:max(12px,env(safe-area-inset-top));left:12px;width:48px;height:48px;touch-action:manipulation}
  @media(max-width:620px){
   #app.w{padding:72px 12px calc(24px + env(safe-area-inset-bottom))!important}
   .game-home-hero{border-radius:19px;padding:21px 17px}
   .game-home-actions{grid-template-columns:1fr}
   .game-home-actions button{min-height:70px}
   .game-home-stats{gap:6px}
   .game-home-stats div{padding:8px 6px}
   .game-home-stats b{font-size:17px}
   #ui-settings-panel .ui-setting{grid-template-columns:1fr;gap:7px;padding:11px 0}
   #ui-settings-panel .ui-actions{display:grid;grid-template-columns:1fr 1fr}
   #ui-settings-panel .ui-actions [data-save]{grid-column:1/-1;grid-row:1}
  }
  @media(prefers-reduced-motion:reduce){body:before,body:after,.game-home-hero:before,.game-home-hero:after{animation:none!important}}
 `;
 document.head.appendChild(style);
 const originalHome=home;
 home=function(){
  if(B)clearInterval(B.iv);B=null;rs=0;
  const nm=pEsc(S.nm||'Nhà thám hiểm'),av=pEsc(S.av||'🧙');
  app.innerHTML=H()+`
   <section class="game-home-hero">
    <div class="game-home-player"><div class="game-home-avatar">${av}</div><div><div class="game-home-kicker">⚔ KNOWLEDGE RPG · THẾ GIỚI TRI THỨC</div><h1>Chào mừng trở lại, ${nm}!</h1><small>Nhà thám hiểm · Cấp ${S.lv||1}</small></div></div>
    <p>Học để mạnh hơn. Vượt thử thách, đánh bại Boss và cùng bạn bè tranh tài trong đấu trường tri thức.</p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
     <button class="b" onclick="map()">🗺️ Bắt đầu phiêu lưu</button>
     <button onclick="partyMenu()">🌐 Vào đấu trường online</button>
    </div>
    <div class="game-home-stats">
     <div><b>⭐ Lv ${S.lv||1}</b><small>Cấp độ</small></div>
     <div><b>🪙 ${S.gold||0}</b><small>Vàng hiện có</small></div>
     <div><b>👾 ${S.kills||0}</b><small>Quái đã hạ</small></div>
    </div>
   </section>
   <section class="game-home-section"><h2>🎮 Chọn chế độ chơi</h2>
    <div class="game-home-actions">
     <button class="b" onclick="map()"><span class="g-ico">🗺️</span><span><b>Phiêu lưu</b><small>Vượt ải, mở khóa khu vực và hạ Boss</small></span></button>
     <button onclick="endSel()"><span class="g-ico">♾️</span><span><b>Endless</b><small>Sống sót qua những đợt quái bất tận</small></span></button>
     <button onclick="partyMenu()"><span class="g-ico">⚔️</span><span><b>Đấu online</b><small>Tạo phòng hoặc tham gia cùng bạn bè</small></span></button>
     <button onclick="towerScr()"><span class="g-ico">🏰</span><span><b>Tháp tri thức</b><small>Thử thách bản thân qua từng tầng</small></span></button>
    </div>
   </section>
   <section class="game-home-section"><h2>🧙 Nhân vật & tiến trình</h2>
    <div class="game-home-actions">
     <button onclick="char()"><span class="g-ico">🛡️</span><span><b>Nhân vật</b><small>Nâng cấp chỉ số, kỹ năng và trang bị</small></span></button>
     <button onclick="lookScr()"><span class="g-ico">🎭</span><span><b>Avatar & trang phục</b><small>Đổi diện mạo cho nhân vật</small></span></button>
     <button onclick="shop()"><span class="g-ico">💎</span><span><b>Cửa hàng</b><small>Mua vật phẩm và trang phục</small></span></button>
     <button onclick="lbScr()"><span class="g-ico">🏆</span><span><b>Bảng xếp hạng</b><small>Xem thành tích và thứ hạng</small></span></button>
    </div>
    <p class="mu">Kỷ lục Endless: ${S.best||0} đợt · Đúng/Sai: ${S.ok||0}/${S.bad||0}. Dữ liệu tự lưu trên thiết bị.</p>
   </section>`;
  try{const avBox=app.querySelector('.game-home-avatar');if(avBox&&S.avImg)avBox.innerHTML='<img src="'+S.avImg+'" alt="Ảnh đại diện">'}catch(e){}
  try{const nav=document.getElementById('world-sidebar');if(nav)nav.querySelectorAll('[data-go]').forEach(x=>x.classList.toggle('active',x.dataset.go==='home'))}catch(e){}
 };
 // Improve mobile settings: add a live preview label and ensure touch-friendly dialog dismissal.
 const panelOpen=()=>document.getElementById('ui-settings-panel');
 const observer=new MutationObserver(()=>{const p=panelOpen();if(!p||p.dataset.mobileReady)return;p.dataset.mobileReady='1';const sub=p.querySelector('.ui-sub');if(sub)sub.textContent='Tùy chỉnh giao diện trên điện thoại hoặc máy tính. Cài đặt được lưu riêng trên thiết bị này.';});
 observer.observe(document.body,{childList:true,subtree:true});
})();


/* ===== HOME QUICK NAV: gom 5 thanh chức năng thành một thanh ngang ===== */
(function(){
 if(window.__homeQuickNavInstalled)return;window.__homeQuickNavInstalled=true;
 const app=document.getElementById('app');
 const style=document.createElement('style');
 style.id='home-quick-nav-style';
 style.textContent=`
  .home-quick-nav{display:flex;align-items:stretch;gap:9px;width:100%;max-width:100%;margin:8px 0 16px;padding:3px 1px 9px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:thin;-webkit-overflow-scrolling:touch;touch-action:pan-x}
  .home-quick-nav>*{flex:0 0 auto!important;width:auto!important;min-width:138px;max-width:190px;min-height:48px!important;height:auto!important;margin:0!important;padding:9px 13px!important;border-radius:12px!important;white-space:nowrap;display:flex!important;align-items:center;justify-content:flex-start;gap:8px;text-align:left;font-size:13px;line-height:1.25;box-sizing:border-box}
  .home-quick-nav .g-ico,.home-quick-nav>button>span:first-child{font-size:18px!important;width:auto!important;height:auto!important;min-width:22px;flex:0 0 auto}
  .home-quick-nav>button>span:not(:first-child){min-width:0}
  .home-quick-nav b,.home-quick-nav strong{font-size:13px;white-space:nowrap}
  .home-quick-nav small{display:none!important}
  .home-quick-nav>button:after{display:none!important}
  @media(min-width:900px){.home-quick-nav{overflow-x:visible;flex-wrap:wrap}.home-quick-nav>*{min-width:0;flex:1 1 145px!important;max-width:none}}
  @media(max-width:620px){.home-quick-nav{gap:7px;margin:7px 0 12px;padding-bottom:7px}.home-quick-nav>*{min-width:132px;max-width:160px;min-height:44px!important;padding:8px 10px!important}}
 `;
 document.head.appendChild(style);
 const ids=['studycard','essaycard','clubcard'];
 const findItems=()=>[
  ...ids.map(id=>app.querySelector('#'+id)).filter(Boolean),
  app.querySelector('.skill-tab-shortcut'),
  app.querySelector('button.daily-home-card:not(#studycard):not(#essaycard):not(#clubcard)')
 ].filter(Boolean);
 let scheduled=false;
 const arrange=()=>{
  scheduled=false;
  const hero=app.querySelector('.game-home-hero');
  if(!hero)return;
  const items=findItems();
  if(!items.length)return;
  let nav=app.querySelector('#home-quick-nav');
  if(!nav){nav=document.createElement('nav');nav.id='home-quick-nav';nav.className='home-quick-nav';nav.setAttribute('aria-label','Lối tắt');hero.insertAdjacentElement('afterend',nav)}
  // Keep the five shortcuts in a single horizontal strip, retaining original handlers.
  items.forEach(el=>{if(el.parentElement!==nav)nav.appendChild(el)});
  nav.hidden=!nav.children.length;
 };
 const queue=()=>{if(scheduled)return;scheduled=true;setTimeout(arrange,0)};
 new MutationObserver(queue).observe(app,{childList:true,subtree:true});
 const oldHome=window.home;
 if(typeof oldHome==='function')window.home=function(){oldHome.apply(this,arguments);queue();setTimeout(arrange,30)};
 queue();
})();

/* ===== DAILY QUESTS + AVATAR UPLOAD + EXTRA GAME JUICE ===== */
(function(){
 const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const goals=[{id:'answers',name:'Khởi động trí tuệ',desc:'Trả lời 8 câu hỏi bất kỳ',target:8,icon:'🧠',reward:45},{id:'correct',name:'Bách phát bách trúng',desc:'Trả lời đúng 5 câu hỏi',target:5,icon:'🎯',reward:55},{id:'kills',name:'Thợ săn quái vật',desc:'Hạ gục 2 quái vật',target:2,icon:'⚔️',reward:65}];
 function daily(){if(!S.daily||S.daily.date!==today())S.daily={date:today(),progress:{answers:0,correct:0,kills:0},claimed:[]};if(!S.daily.progress)S.daily.progress={answers:0,correct:0,kills:0};if(!Array.isArray(S.daily.claimed))S.daily.claimed=[];return S.daily}
 function progress(k,n){const d=daily();d.progress[k]=Math.min(999,(d.progress[k]||0)+n);save()}
 window.dailyScr=function(){
  const d=daily(),done=goals.filter(g=>d.progress[g.id] >= g.target).length;
  const cards=goals.map(g=>{const n=Math.min(g.target,d.progress[g.id]||0),claimed=d.claimed.includes(g.id),ready=n>=g.target;return '<article class="daily-card '+(ready?'daily-ready':'')+'"><div class="daily-icon">'+g.icon+'</div><div class="daily-info"><b>'+g.name+'</b><small>'+g.desc+'</small><div class="daily-track"><i style="width:'+Math.round(n/g.target*100)+'%"></i></div><small>'+n+'/'+g.target+' · Thưởng '+g.reward+' 🪙</small></div><button '+(!ready||claimed?'disabled':'')+' onclick="claimDaily(\''+g.id+'\')">'+(claimed?'Đã nhận':ready?'Nhận thưởng':'Đang làm')+'</button></article>'}).join('');
  app.innerHTML=H()+'<button class=l onclick="home()">← Menu</button><section class="daily-hero"><div class="daily-orb">✦</div><small>DAILY QUESTS · '+d.date+'</small><h1>Thử thách hàng ngày</h1><p>Hoàn thành nhiệm vụ, nhận vàng và giữ nhịp chinh phục mỗi ngày.</p><div class="daily-summary"><b>'+done+'/3</b><span>nhiệm vụ hoàn thành</span></div></section><section class="daily-list">'+cards+'</section><p class="mu">Nhiệm vụ làm mới theo ngày trên thiết bị của bạn. Tiến độ được lưu cùng hồ sơ hiện tại.</p>';
 };
 window.claimDaily=function(id){const g=goals.find(x=>x.id===id),d=daily();if(!g||d.claimed.includes(id)||(d.progress[id]||0)<g.target)return;d.claimed.push(id);S.gold=(S.gold||0)+g.reward;save();dailyScr()};
 const oldAns=window.ans;
 if(typeof oldAns==='function')window.ans=function(v){const active=typeof B!=='undefined'&&B&&B.ph==='q';oldAns(v);if(active&&typeof B!=='undefined'&&B&&B.ph==='f'){progress('answers',1);if(B.good)progress('correct',1)}};
 // Count each defeated monster once, resetting when a new battle begins.
 let lastKills=0,lastBattle=null;
 setInterval(()=>{try{if(typeof B==='undefined'||!B){lastBattle=null;lastKills=0;return}if(B!==lastBattle){lastBattle=B;lastKills=0}const k=B.k||0;if(k>lastKills)progress('kills',k-lastKills);lastKills=k}catch(e){}},500);
 if(Array.isArray(AV)){['🦁','🐼','🐸','🦈','🦅','🐙','🦖','🦋','🦇','🦝','🐯','🐧','👾','🥷','🧝','🧛','🧚','🧑‍🚀','🧙‍♀️','🦸'].forEach(a=>{if(!AV.includes(a))AV.push(a)})}
 const oldPick=window.pickLookAvatar;
 if(typeof oldPick==='function')window.pickLookAvatar=function(i){S.avImg='';try{if(PID)LS.d('rpgAvatar_'+PID)}catch(e){}oldPick(i)};
 const oldLook=window.lookScr;
 if(typeof oldLook==='function')window.lookScr=function(){
  oldLook();
  const card=app.querySelector('.c');if(!card)return;
  const preview=card.querySelector('.look-avatar span');
  if(preview&&S.avImg)preview.innerHTML='<img src="'+S.avImg+'" alt="Avatar tùy chỉnh">';
  const area=card.querySelector('.look-preview');
  if(area&&!card.querySelector('#avatar-device'))area.insertAdjacentHTML('afterend','<div class="avatar-upload"><label for="avatar-device">📷 Tải ảnh đại diện từ thiết bị</label><input id="avatar-device" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><small>Ảnh được thu nhỏ và lưu trong hồ sơ trên thiết bị này.</small><button type="button" onclick="clearCustomAvatar()">Dùng lại avatar mặc định</button></div>');
  const input=card.querySelector('#avatar-device');if(input&&!input.dataset.bound){input.dataset.bound='1';input.addEventListener('change',function(){const file=this.files&&this.files[0];if(!file)return;if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)){alert('Chọn ảnh PNG, JPG, WEBP hoặc GIF nhé.');this.value='';return}if(file.size>8*1024*1024){alert('Ảnh tối đa 8 MB nhé.');this.value='';return}const reader=new FileReader();reader.onerror=()=>alert('Không đọc được ảnh. Thử chọn file khác nhé.');reader.onload=()=>{const im=new Image();im.onerror=()=>alert('Ảnh bị lỗi hoặc định dạng không hỗ trợ.');im.onload=()=>{const c=document.createElement('canvas'),max=320,scale=Math.min(1,max/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const ctx=c.getContext('2d');if(!ctx){alert('Trình duyệt không hỗ trợ xử lý ảnh.');return}ctx.drawImage(im,0,0,c.width,c.height);S.avImg=c.toDataURL('image/jpeg',.78);try{if(PID)LS.s('rpgAvatar_'+PID,S.avImg);save()}catch(e){}lookScr()};im.src=reader.result};reader.readAsDataURL(file)})}
 };
 window.clearCustomAvatar=function(){S.avImg='';try{if(PID)LS.d('rpgAvatar_'+PID)}catch(e){}save();lookScr()};
 const sync=()=>{try{const el=document.querySelector('#ws-avatar');if(el){if(S.avImg)el.innerHTML='<img src="'+S.avImg+'" alt="" style="width:34px;height:34px;border-radius:50%;object-fit:cover">';else el.textContent=S.av||'🧙'}}catch(e){}};
 setInterval(sync,350);
 const baseHome=window.home;
 if(typeof baseHome==='function')window.home=function(){baseHome();const hero=app.querySelector('.game-home-hero');if(hero&&!app.querySelector('.daily-home-card'))hero.insertAdjacentHTML('afterend','<button class="daily-home-card" onclick="dailyScr()"><span>🎁</span><span><b>Thử thách hàng ngày</b><small>Hoàn thành nhiệm vụ · Nhận vàng miễn phí</small></span><strong>›</strong></button>')};
 const css=document.createElement('style');css.id='daily-avatar-polish';css.textContent=`
 .daily-home-card{width:100%;display:flex;align-items:center;gap:13px;text-align:left;margin:0 0 14px;padding:15px 17px;border:1px solid #f2ca78aa;border-radius:17px;color:#fff;background:linear-gradient(110deg,#68451c,#a36a26 55%,#553b65);box-shadow:0 9px 28px #5b3c242c;cursor:pointer;transition:transform .2s,box-shadow .2s;animation:dailyPulse 4s ease-in-out infinite}
 .daily-home-card:hover{transform:translateY(-3px);box-shadow:0 14px 32px #5b3c2444}.daily-home-card>span:first-child{font-size:28px}.daily-home-card b,.daily-home-card small{display:block}.daily-home-card small{opacity:.8;font-size:11px;margin-top:3px}.daily-home-card strong{margin-left:auto;font-size:25px}
 @keyframes dailyPulse{50%{box-shadow:0 10px 34px #d69b4544,0 0 0 3px #e8bb6330}}
 .daily-hero{position:relative;overflow:hidden;padding:25px;border-radius:22px;color:#fff;background:linear-gradient(125deg,#152640,#3c376c 58%,#8b552f);box-shadow:0 18px 48px #15243e33;margin:10px 0 16px}.daily-hero>small{letter-spacing:2px;color:#f7d99a;font-weight:800}.daily-hero h1{font-size:clamp(27px,5vw,38px);margin:9px 0}.daily-hero p{color:#e3e4f4}.daily-orb{position:absolute;right:28px;top:14px;font-size:74px;color:#ffe3a0;opacity:.7;animation:dailyFloat 4s ease-in-out infinite;text-shadow:0 0 30px #ffcf72}.daily-summary{display:flex;align-items:center;gap:10px}.daily-summary b{font-size:25px}.daily-summary span{opacity:.8;font-size:12px}
 .daily-list{display:grid;gap:10px}.daily-card{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--ln);border-radius:16px;background:var(--pn);box-shadow:0 6px 18px #172f3c0c}.daily-icon{font-size:28px}.daily-info{flex:1;min-width:0}.daily-info b,.daily-info small{display:block}.daily-info small{font-size:11px;opacity:.72;margin-top:4px}.daily-track{height:7px;background:var(--ln);border-radius:20px;overflow:hidden;margin-top:9px}.daily-track i{display:block;height:100%;border-radius:20px;background:linear-gradient(90deg,#42b9a5,#e8bd65);transition:width .5s}.daily-card button{min-width:83px;padding:9px;border:0;border-radius:10px;background:#b27b32;color:#fff;font-weight:700}.daily-card button:disabled{opacity:.45;filter:grayscale(.5)}.daily-ready{border-color:#d4a64f;box-shadow:0 0 0 1px #d4a64f44,0 8px 24px #d4a64f1b}
 .avatar-upload{display:grid;gap:8px;margin:12px 0 18px;padding:14px;border:1px dashed var(--gd);border-radius:14px;background:var(--pn)}.avatar-upload label{font-weight:800}.avatar-upload input{max-width:100%}.avatar-upload small{opacity:.7}.avatar-upload button{justify-self:start;padding:7px 10px;border-radius:9px}.look-avatar span img{width:100px;height:100px;object-fit:cover;border-radius:50%}.look-pick{min-height:85px;transition:transform .18s,box-shadow .18s}.look-pick:hover{transform:translateY(-3px);box-shadow:0 8px 20px #142a3c20}
 @keyframes dailyFloat{50%{transform:translateY(-10px) rotate(12deg)}}@media(max-width:620px){.daily-hero{padding:21px 17px}.daily-card{align-items:flex-start;flex-wrap:wrap}.daily-card button{margin-left:40px}.daily-home-card{padding:13px}.look-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
 @media(prefers-reduced-motion:reduce){.daily-home-card,.daily-orb{animation:none!important}}
 `;document.head.appendChild(css);
})();

/* ===== SKILL TREE TAB + MULTIPLAYER MODES + NEBULA BACKGROUND ===== */
(function(){
 'use strict';
 const css=document.createElement('style');
 css.id='skill-tree-modes-nebula';
 css.textContent=`
  .skill-tree-hero{position:relative;overflow:hidden;padding:25px;border-radius:23px;color:#f7fbff;background:linear-gradient(125deg,#101d38,#283d70 55%,#603d72);box-shadow:0 18px 48px #101d3833;margin:10px 0 18px}
  .skill-tree-hero:after{content:"✧";position:absolute;right:8%;top:8%;font-size:90px;color:#f4d58d88;animation:treeSigil 8s ease-in-out infinite}
  .skill-tree-hero h1{font-size:clamp(27px,5vw,38px);margin:8px 0}.skill-tree-hero p{color:#d9e2f6;max-width:620px}
  .skill-tree-meta{display:flex;gap:9px;flex-wrap:wrap}.skill-tree-meta span{padding:8px 12px;border:1px solid #ffffff30;border-radius:30px;background:#ffffff12}
  .skill-core-tree{margin:14px 0 22px;padding:15px;border:1px solid #d9b76a55;border-radius:18px;background:linear-gradient(145deg,#172b49,#101c31);color:#eff5ff;box-shadow:0 12px 28px #07152c55}
  .skill-core-heading{display:flex;align-items:center;gap:11px;margin-bottom:12px}.skill-core-heading>span{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:linear-gradient(145deg,#b68b45,#6d4d7c);font-size:23px}.skill-core-heading b,.skill-core-heading small{display:block}.skill-core-heading b{letter-spacing:.09em}.skill-core-heading small{color:#9eb2d0;font-size:11px;margin-top:3px}
  .skill-core-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .skill-core-node{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:center;gap:9px;padding:10px;border-radius:13px;background:linear-gradient(120deg,#203754,#14243a);border:1px solid #d5b36b38}
  .skill-core-icon{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:21px;background:linear-gradient(145deg,#42618b,#273754);box-shadow:inset 0 1px #ffffff44}
  .skill-core-node .skill-node-copy b,.skill-core-node .skill-node-copy small{display:block}.skill-core-node .skill-node-copy b{font-size:12px}.skill-core-node .skill-node-copy small{font-size:10px;color:#a9bad2;margin-top:3px}.skill-core-level{color:#f1cd83!important}
  .skill-core-node button{grid-column:2/4;min-height:30px;padding:5px 8px;font-size:10px;background:linear-gradient(100deg,#96703a,#6d5a9c)}
  .skill-core-node.unlocked{border-color:#e8c77b99;box-shadow:0 0 15px #d6aa4a18}
  .skill-tree-trunk{display:flex;align-items:center;gap:12px;justify-content:center;color:#c6a66b;font-size:10px;letter-spacing:.16em;font-weight:800;margin:16px auto 4px}
  .skill-tree-trunk i{height:1px;flex:1;background:linear-gradient(90deg,transparent,#c6a66b99,transparent)}
  .unified-seven-tree{margin:14px 0;padding:14px 5px;border:1px solid #c5a66b66;border-radius:20px;background:radial-gradient(ellipse at 50% 0%,#d6b35a18,transparent 55%),linear-gradient(145deg,#111d35,#0b1427);overflow:hidden}
  .unified-seven-head{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center}
  .unified-seven-head>div{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:clamp(6px,1.2vw,10px);font-weight:800;white-space:nowrap}
  .unified-seven-head span{font-size:20px}.unified-seven-svg{display:block;width:100%;max-width:690px;height:auto;margin:8px auto;overflow:visible}
  .unified-seven-svg g:hover circle{filter:drop-shadow(0 0 8px #e9c36c88);stroke-width:5}
  .unified-skill-detail{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:15px 17px;margin:12px 0;border:1px solid #c6a66b88;border-radius:15px;background:linear-gradient(110deg,#172943,#29223e);color:#edf4ff}
  .unified-skill-detail h3{margin:4px 0;font-size:19px}.unified-skill-detail p{margin:6px 0;font-size:12px;color:#c1cde0}.unified-skill-detail small{color:#a9bad4}
  .unified-skill-detail button{min-width:145px;padding:11px;border:0;border-radius:10px;background:linear-gradient(100deg,#94703b,#d1a95f);color:white;font-weight:800}.unified-skill-detail button:disabled{opacity:.42;filter:grayscale(1)}
  @media(max-width:760px){.unified-seven-tree{padding:10px 0}.unified-seven-head span{font-size:15px}.unified-seven-head>div{font-size:6px}.unified-skill-detail{align-items:stretch;flex-direction:column}.unified-skill-detail button{width:100%}}
  .character-skill-tree{max-width:100%;overflow:hidden}
  .skill-map-wrap{width:100%;overflow-x:auto;overscroll-behavior-x:contain;border:1px solid #c7a86b55;border-radius:22px;background:radial-gradient(ellipse at 50% 0%,#c5a05c19,transparent 38%),linear-gradient(155deg,#0c1930,#101a2b);padding:24px 12px 30px;scrollbar-color:#9a8055 #14233a;scrollbar-width:thin}
  .skill-map-svg{display:block;width:100%;min-width:940px;height:auto;overflow:visible}
  .skill-map-node{cursor:pointer;transition:filter .2s,opacity .2s}.skill-map-node:hover{filter:drop-shadow(0 0 9px #e8c77988)}
  .skill-map-node.is-selected{filter:drop-shadow(0 0 11px #f5d78b99)}
  .skill-map-node.is-open circle{filter:drop-shadow(0 0 6px #d8b66b44)}
  .skill-map-label text{font-family:inherit;letter-spacing:.04em}
  .skill-map-detail{display:flex;justify-content:space-between;align-items:center;gap:18px;margin:18px 0;padding:20px 22px;border:1px solid #d2b36f77;border-radius:20px;background:linear-gradient(120deg,#172943,#292440);color:#eef4ff;box-shadow:0 12px 30px #07152c30}
  .skill-map-detail h3{margin:5px 0 7px;font-size:21px}.skill-map-detail p{margin:5px 0;color:#c1cde0;font-size:13px}.skill-map-detail small{color:#a9bad4}.skill-map-detail button{min-width:175px;padding:13px 17px;border:0;border-radius:12px;background:linear-gradient(110deg,#9a743c,#d4b46d);color:#fff;font-weight:900;letter-spacing:.04em}.skill-map-detail button:disabled{opacity:.4;filter:grayscale(1)}
  .skill-map-root-tag{padding:9px 13px;border:1px solid #d4b46d66;border-radius:20px;color:#f2d99f;font-size:11px;font-weight:800}
  .skill-map-legend{display:flex;justify-content:center;gap:18px;flex-wrap:wrap;padding:13px 8px;color:var(--mu);font-size:11px}
  .skill-map-footer{padding:14px 17px;border:1px solid #c6a66b33;border-radius:14px;background:linear-gradient(120deg,#182941,#172136);color:#afbdd2;font-size:12px;line-height:1.6}
  @media(max-width:680px){.skill-map-wrap{padding:18px 6px}.skill-map-svg{min-width:900px}.skill-map-detail{align-items:stretch;flex-direction:column;padding:17px}.skill-map-detail button{width:100%}.skill-map-legend{gap:9px;font-size:10px}}
  .character-skill-tree{margin:18px 0 28px;scroll-margin-top:18px}.character-skill-tree .skill-tree-hero{border:1px solid #9bb7ee44;background:radial-gradient(circle at 90% 10%,#9c78df55,transparent 28%),linear-gradient(125deg,#09172e,#1b3761 52%,#472b65)}
  .character-skill-tree .skill-tree-hero h2{font-size:clamp(24px,4vw,34px);margin:7px 0;color:#fff;letter-spacing:.04em}
  .character-skill-tree .skill-tree-branches{grid-template-columns:1fr;gap:15px;display:none}
  .character-skill-tree .skill-branch{position:relative;overflow:hidden;background:linear-gradient(160deg,#182b49,#111d32);border:1px solid #9bb7ee38;color:#edf4ff;box-shadow:0 12px 30px #06122655}
  .skill-branch-head{display:flex;align-items:center;gap:10px}.skill-branch-emblem{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:linear-gradient(145deg,#456a9e,#273b65);font-size:25px;box-shadow:inset 0 1px #ffffff44,0 5px 15px #0004}
  .branch-time .skill-branch-emblem{background:linear-gradient(145deg,#9a713a,#583e79)}.branch-will .skill-branch-emblem{background:linear-gradient(145deg,#39806c,#23465c)}
  .skill-branch-head h3{margin:0;font-size:15px;letter-spacing:.06em}.skill-branch-head small{color:#9fb5d8}.skill-branch-count{margin-left:auto;padding:5px 8px;border-radius:20px;background:#ffffff12;font-size:11px}
  .character-skill-tree .skill-branch>p{min-height:42px;color:#aebfda;line-height:1.45}
  .skill-node-path{position:relative}.skill-node-path:before{content:"";position:absolute;left:21px;top:22px;bottom:22px;width:2px;background:linear-gradient(#75b9ff66,#c6a4ff55,#ffffff0a)}
  .character-skill-tree .skill-node{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:center;gap:9px;margin:9px 0;padding:10px;background:#0c1930;border-color:#7895c02b;border-radius:13px}
  .character-skill-tree .skill-node:before{display:none}.character-skill-tree .skill-node-icon{position:relative;z-index:1;width:40px;height:40px;margin:0;border:1px solid #ffffff22;background:linear-gradient(145deg,#29466f,#172945)}
  .character-skill-tree .skill-node-copy b{font-size:12px;color:#eaf2ff}.character-skill-tree .skill-node-copy small{font-size:10px;margin:3px 0 0;color:#9fb1cc}
  .skill-node-tier{font-size:9px;color:#91a9ce;border:1px solid #ffffff22;border-radius:6px;padding:3px 5px}
  .character-skill-tree .skill-node button{grid-column:2/4;min-height:31px;padding:5px 8px;font-size:10px;background:linear-gradient(100deg,#527eb5,#8b6ac2)}
  .character-skill-tree .skill-node.unlocked{border-color:#e9c36c99;background:linear-gradient(110deg,#293a4f,#17243a);box-shadow:0 0 18px #e9c36c17}
  .character-skill-tree .skill-node.unlocked .skill-node-icon{background:linear-gradient(145deg,#a77d36,#6e4b8c);box-shadow:0 0 16px #e9c36c66}
  .character-skill-tree .skill-node.locked{opacity:.7}
  .skill-tab-shortcut{margin:8px 0 14px;width:100%;padding:14px 16px;border:1px solid #b69a60;border-radius:15px;text-align:left;background:linear-gradient(110deg,#182c4a,#55416d);color:#fff;display:flex;gap:12px;align-items:center}
  .skill-tab-shortcut strong,.skill-tab-shortcut small{display:block}.skill-tab-shortcut small{opacity:.75;margin-top:3px}
  .skill-tree-branches{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}
  .skill-branch{padding:15px;border:1px solid var(--ln);border-radius:18px;background:var(--pn);box-shadow:0 8px 25px #182d4010;min-width:0}
  .skill-branch h3{margin:0 0 5px}.skill-branch>p{font-size:11px;opacity:.7;min-height:30px}
  .skill-node{position:relative;padding:12px;margin:13px 0;border:1px solid var(--ln);border-radius:14px;background:var(--bg);transition:transform .2s,border-color .2s,box-shadow .2s}
  .skill-node:before{content:"";position:absolute;width:2px;height:14px;background:linear-gradient(var(--ac),transparent);top:-14px;left:25px}
  .skill-node:first-of-type:before{display:none}.skill-node.unlocked{border-color:#c49a51;box-shadow:0 0 0 1px #c49a5133,0 8px 20px #c49a5118}
  .skill-node.unlocked .skill-node-icon{box-shadow:0 0 18px #d9ad5b66}
  .skill-node-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:linear-gradient(145deg,#243c62,#526c9a);color:white;font-size:22px;margin-bottom:9px}
  .skill-node b{display:block}.skill-node small{display:block;opacity:.72;line-height:1.45;margin:5px 0 9px}
  .skill-node button{width:100%;min-height:38px;border:0;border-radius:10px;background:linear-gradient(100deg,#94703b,#d1a95f);color:#fff;font-weight:800}.skill-node button:disabled{opacity:.42;filter:grayscale(1)}
  .skill-tree-foot{margin-top:15px;padding:13px;border-radius:14px;background:var(--pn);border:1px solid var(--ln);font-size:12px}
  .skill-tab-shortcut{margin:8px 0 14px;width:100%;padding:14px 16px;border:1px solid #b69a60;border-radius:15px;text-align:left;background:linear-gradient(110deg,#182c4a,#55416d);color:#fff;display:flex;gap:12px;align-items:center}
  .skill-tab-shortcut strong,.skill-tab-shortcut small{display:block}.skill-tab-shortcut small{opacity:.75;margin-top:3px}
  #world-nebula{position:fixed;inset:-20%;z-index:-2;pointer-events:none;opacity:.8;background:radial-gradient(ellipse at 12% 24%,#4f8d9a22,transparent 35%),radial-gradient(ellipse at 84% 18%,#8064c52b,transparent 34%),radial-gradient(ellipse at 58% 88%,#d29a5720,transparent 38%);filter:blur(18px);animation:nebulaFlow 28s ease-in-out infinite alternate}
  #world-nebula:before,#world-nebula:after{content:"";position:absolute;inset:0;background-image:radial-gradient(2px 2px at 12% 20%,#fff9 45%,transparent 60%),radial-gradient(1px 1px at 30% 70%,#d9efffbd 45%,transparent 60%),radial-gradient(2px 2px at 74% 33%,#ffe4b7bb 45%,transparent 60%),radial-gradient(1px 1px at 91% 82%,#fff9 45%,transparent 60%),radial-gradient(1px 1px at 54% 44%,#d4dcffcc 45%,transparent 60%);background-size:370px 310px;animation:starField 42s linear infinite}
  #world-nebula:after{opacity:.45;transform:scale(1.3);background-position:80px 40px;animation-duration:65s;animation-direction:reverse}
  @keyframes nebulaFlow{0%{transform:translate3d(-2%,-1%,0) scale(.96) rotate(-2deg)}100%{transform:translate3d(2%,2%,0) scale(1.08) rotate(3deg)}}
  @keyframes starField{from{background-position:0 0}to{background-position:370px 310px}}
  @keyframes treeSigil{50%{transform:rotate(25deg) scale(1.08);opacity:.55}}
  @media(max-width:900px){.character-skill-tree .skill-tree-branches{grid-template-columns:1fr}}\n  @media(max-width:620px){.skill-core-grid{grid-template-columns:1fr}.skill-core-node{grid-template-columns:40px minmax(0,1fr) auto}}\n  @media(max-width:760px){.skill-tree-branches{grid-template-columns:1fr}.skill-branch>p{min-height:0}.skill-tree-hero{padding:21px 17px}.skill-node{display:grid;grid-template-columns:48px 1fr;column-gap:10px}.skill-node-icon{grid-row:1/4}.skill-node button{grid-column:2}}
  @media(prefers-reduced-motion:reduce){#world-nebula,#world-nebula:before,#world-nebula:after,.skill-tree-hero:after{animation:none!important}}
 `;
 document.head.appendChild(css);
 if(!document.getElementById('world-nebula')){const n=document.createElement('div');n.id='world-nebula';document.body.prepend(n)}
 const branches=[
  {id:'mind',name:'🧠 TRÍ TUỆ',tag:'Bậc thầy chiến thuật',desc:'Gia tăng điểm thưởng nhờ kiến thức và độ chính xác.',nodes:[
   ['mind1','📖','Ghi nhớ nhanh','+1 điểm mỗi câu đúng',100,1],['mind2','🎯','Tập trung tuyệt đối','+2 điểm mỗi câu đúng',180,2],['mind3','💎','Tư duy đa chiều','+3 điểm mỗi câu đúng',280,3],['mind4','🧿','Minh triết cổ xưa','+4 điểm mỗi câu đúng',420,4],['mind5','👁️','Toàn tri','+5 điểm mỗi câu đúng',600,5]]},
  {id:'time',name:'⚡ TỐC ĐỘ',tag:'Kẻ điều khiển thời gian',desc:'Biến từng giây còn lại thành lợi thế trong giao tranh.',nodes:[
   ['time1','⏱️','Phản xạ bản năng','+1 điểm tốc độ',100,1],['time2','🌪️','Lướt gió','+2 điểm tốc độ',180,2],['time3','⚡','Tia chớp','+3 điểm tốc độ',280,3],['time4','🌀','Dòng thời không','+4 điểm tốc độ',420,4],['time5','☄️','Thần tốc','+5 điểm tốc độ',600,5]]},
  {id:'will',name:'🛡️ BỀN BỈ',tag:'Pháo đài bất khuất',desc:'Rèn luyện sức bền và khả năng sống sót qua thử thách.',nodes:[
   ['will1','❤️','Sinh lực cường hóa','Nội tại phòng thủ cấp I',100,0],['will2','🔥','Ý chí thép','Nội tại phòng thủ cấp II',180,0],['will3','🪨','Giáp tinh thần','Nội tại phòng thủ cấp III',280,0],['will4','🏰','Thành lũy bất diệt','Nội tại phòng thủ cấp IV',420,0],['will5','👑','Bất khuất','Nội tại phòng thủ tối thượng',600,0]]}
 ].map(b=>({...b,nodes:b.nodes.map(n=>({id:n[0],icon:n[1],name:n[2],desc:n[3],cost:n[4],bonus:n[5]}))}));
 const treeData=()=>{S.skillTree=S.skillTree||{};const k=String(Math.max(0,Number(S.cls)||0));S.skillTree[k]=S.skillTree[k]||{};return S.skillTree[k]};
 window.__branches=branches;window.treeData=treeData;
  window.buyTreeNode=function(id){if(!S.skillTreeRoot&&!TR.some(n=>Number(S.sx[n[0]]||0)>0)&&!Object.keys(treeData()).some(k=>treeData()[k]))return;
  const d=treeData();let found=null,idx=-1;
  branches.forEach(b=>b.nodes.forEach((n,i)=>{if(n.id===id){found=n;idx=i}}));
  if(!found||d[id])return;
  const branch=branches.find(b=>b.nodes.includes(found));
  if(idx>0&&!d[branch.nodes[idx-1].id])return alert('Mở kỹ năng phía trước trước nhé!');
  if((Number(S.gold)||0)<found.cost)return alert('Chưa đủ vàng để mở kỹ năng này.');
  S.gold-=found.cost;d[id]=true;save();skillTreeScr();
 };
 window.renderCharacterSkillTree=function(){
  const d=treeData(),cls=(typeof CL!=='undefined'&&CL[Math.max(0,Math.min(CL.length-1,Number(S.cls)||0))])||['Nhà thám hiểm'];
  const colors=['#f07845','#55b6e8','#35c5cf','#b5ca45','#9b83db','#d9ad55','#56b8a8','#e6c34d','#c98b5a','#e2655f'];
  const ext=ids=>branches.filter(b=>ids.includes(b.id)).flatMap(b=>b.nodes.map((n,j)=>({...n,kind:'extra',branch:b,index:j})));
   const groups=[
   {id:'atk',name:'TẤN CÔNG',icon:'⚔️',color:colors[0],nodes:TR.filter(n=>n[7]===0).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n}))},
   {id:'def',name:'PHÒNG THỦ',icon:'🛡️',color:colors[1],nodes:TR.filter(n=>n[7]===1).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n})).concat(ext(['will']))},
   {id:'study',name:'HỌC THUẬT',icon:'📚',color:colors[2],nodes:TR.filter(n=>n[7]===2).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n})).concat(ext(['mind','time']))},
   {id:'resource',name:'TÀI NGUYÊN',icon:'💎',color:colors[3],nodes:TR.filter(n=>n[7]===3).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n}))},
   {id:'luck',name:'MAY MẮN',icon:'🍀',color:colors[7],nodes:TR.filter(n=>n[7]===4).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n}))},
    {id:'forge',name:'RÈN ĐÚC',icon:'🔨',color:colors[8],nodes:TR.filter(n=>n[7]===5).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n}))},
    {id:'elem',name:'NGUYÊN TỐ',icon:'🔥',color:colors[9],nodes:TR.filter(n=>n[7]===6).map(n=>({id:n[0],name:n[1],icon:n[3],desc:n[6],kind:'rpg',data:n}))}
  ];
  const core=(typeof SK!=='undefined'?SK:[]).map((k,i)=>({id:'core'+i,name:k[0],desc:k[1],icon:['⚔️','🛡️','💰','💚'][i],level:Number(S.sk&&S.sk[i]||0),max:k[2],required:k[3],cost:30*(Number(S.sk&&S.sk[i]||0)+1)**2,index:i}));
  const root={x:550,y:72},coreY=220,branchTop=420,stepY=142,branchXs=groups.map((g,i)=>110+i*147);
  const rootOpen=!!S.skillTreeRoot||core.some(n=>n.level>0)||TR.some(n=>Number(S.sx[n[0]]||0)>0)||Object.keys(d).some(k=>d[k]);
  const selectedId=(!rootOpen?'root':window.unifiedSelectedSkill||'pw');
  const selectedGroup=groups.find(g=>g.nodes.some(n=>n.id===selectedId));
  const selectedNode=selectedGroup&&selectedGroup.nodes.find(n=>n.id===selectedId);
  const totalExtra=Object.keys(d).filter(k=>d[k]).length,totalRpg=TR.filter(n=>n[7]<99&&Number(S.sx[n[0]]||0)>0).length,totalCore=core.reduce((a,n)=>a+(n.level>0?1:0),0);
  let detail='';
  if(selectedNode&&selectedNode.kind==='rpg'){
   const n=selectedNode.data,lv=Number(S.sx[n[0]]||0),cost=Math.round(35*(lv+1)*(lv+1)*(1-.05*X('cut'))),eligible=rootOpen&&(!n[5]||Number(S.sx[n[5]]||0)>0)&&Number(S.lv||0)>=n[8],fmt=v=>'+'+(v*n[9])+n[10];
   detail='<div class="skill-map-detail"><div><small>'+selectedGroup.name+' · KỸ NĂNG RPG</small><h3>'+n[1]+'</h3><p>'+n[6]+'</p><p>Hiện tại <b>'+fmt(lv)+'</b> · Sau nâng <b>'+(lv>=n[4]?'Tối đa':fmt(lv+1))+'</b></p><small>'+ (n[5]?'Cần mở '+(TR.find(v=>v[0]===n[5])||[])[1]+' · ':'')+'Yêu cầu Lv '+n[8]+' · Cấp '+lv+'/'+n[4]+'</small></div><button '+(!eligible||lv>=n[4]||Number(S.gold||0)<cost?'disabled':'')+' onclick="upUnifiedTree(\''+n[0]+'\')">'+(lv>=n[4]?'TỐI ĐA':!eligible?'🔒 Chưa đủ điều kiện':'NÂNG CẤP · '+cost+' 🪙')+'</button></div>';
  }else if(selectedNode&&selectedNode.kind==='extra'){
   const n=selectedNode,prev=n.index>0?n.branch.nodes[n.index-1]:null,opened=!!d[n.id],eligible=rootOpen&&(!prev||!!d[prev.id]);
   detail='<div class="skill-map-detail"><div><small>'+selectedGroup.name+' · NHÁNH TIẾN HÓA</small><h3>'+n.icon+' '+n.name+'</h3><p>'+n.desc+'</p><small>'+(prev?'Cần mở '+prev.name+' · ':'Node khởi đầu của nhánh')+' · '+(opened?'Đã khai mở':'Chưa khai mở')+'</small></div><button '+(opened||!eligible||Number(S.gold||0)<n.cost?'disabled':'')+' onclick="buyTreeNode(\''+n.id+'\')">'+(opened?'✓ ĐÃ MỞ':!eligible?'🔒 Khóa': 'MỞ · '+n.cost+' 🪙')+'</button></div>';
  }else if(selectedId.startsWith('core')){
   const i=Number(selectedId.slice(4)),n=core[i];
   if(n)detail='<div class="skill-map-detail"><div><small>LÕI NHÂN VẬT · KỸ NĂNG NỀN TẢNG</small><h3>'+n.icon+' '+n.name+'</h3><p>'+n.desc+'</p><small>Cấp '+n.level+'/'+n.max+' · Yêu cầu nhân vật Lv '+n.required+'</small></div><button '+(!rootOpen||S.lv<n.required||n.level>=n.max||Number(S.gold||0)<n.cost?'disabled':'')+' onclick="upUnifiedCore('+i+')">'+(n.level>=n.max?'TỐI ĐA':!rootOpen?'🔒 Mở Mầm tri thức trước':S.lv<n.required?'🔒 Chưa đủ cấp':'NÂNG CẤP · '+n.cost+' 🪙')+'</button></div>';
  }else{
   detail='<div class="skill-map-detail"><div><small>ĐIỂM KHỞI ĐẦU · ROOT NODE</small><h3>✦ Mầm tri thức</h3><p>Mở khóa bốn kỹ năng lõi và bảy đường phát triển. Mỗi node đã mở sẽ dẫn tới tầng nâng cấp tiếp theo.</p><small>'+(rootOpen?'Đã khai mở · tiến trình cũ được giữ nguyên.':'Đây là nâng cấp đầu tiên của toàn bộ cây kỹ năng.')+'</small></div><button '+(rootOpen||Number(S.gold||0)<100?'disabled':'')+' onclick="unlockSkillRoot()">'+(rootOpen?'✓ ĐÃ KHAI MỞ':'KHAI MỞ · 100 🪙')+'</button></div>';
  }
  const glyph={sword:'⚔',star:'✦',flame:'♨',skull:'☠',heart:'♥',shield:'⬟',drop:'♦',sun:'☼',bolt:'ϟ',book:'▤',gem:'◆',coin:'●',rock:'⬢'};
  const isOpen=n=>n.kind==='rpg'?Number(S.sx[n.id]||0)>0:!!d[n.id];
  const branch=selectedGroup||groups.find(g=>g.id===window.unifiedBranch)||groups[0];
  const card=(id,icon,name,sub,open,color)=>'<button class="st-node'+(open?' on':'')+(selectedId===id?' sel':'')+'" style="--c:'+color+'" onclick="selectUnifiedSkill(\''+id+'\')"><u class="ic">'+icon+'</u><span><b>'+pEsc(name)+'</b><small>'+sub+'</small></span></button>';
  const here=id=>selectedId===id?detail:'';
  const map='<div class="st-map">'+card('root','✦','Mầm tri thức',rootOpen?'Đã khai mở':'Mở đầu tiên · 100 🪙',rootOpen,'#f0d28a')+here('root')
   +'<h4>Kỹ năng lõi</h4><div class="st-grid">'+core.map(n=>card(n.id,n.icon,n.name,'Cấp '+n.level+'/'+n.max,n.level>0,'#d8bd7b')).join('')+'</div>'+(selectedId.startsWith('core')?detail:'')
   +'<h4>Nhánh phát triển</h4><div class="st-tabs">'+groups.map(g=>'<button class="'+(g===branch?'sel':'')+'" style="--c:'+g.color+'" onclick="selectUnifiedBranch(\''+g.id+'\')">'+g.icon+' '+g.name+' <small>'+g.nodes.filter(isOpen).length+'/'+g.nodes.length+'</small></button>').join('')+'</div>'
   +'<div class="st-chain">'+branch.nodes.map(n=>card(n.id,n.kind==='extra'?n.icon:(glyph[n.icon]||'✧'),n.name,(n.kind==='extra'?n.branch.name.replace(/^\S+ /,'').toLowerCase()+' · ':'')+(isOpen(n)?(n.kind==='rpg'?'Cấp '+S.sx[n.id]:'Đã mở'):'Chưa mở'),isOpen(n),branch.color)+here(n.id)).join('')+'</div></div>';
  return '<section class="character-skill-tree"><header class="skill-tree-hero"><small>HỆ TIẾN HÓA NHÂN VẬT · ONE CONNECTED SKILL TREE</small><h2>🌌 CÂY KỸ NĂNG</h2><p>Một điểm khởi nguyên, bốn kỹ năng lõi và bảy con đường phát triển. Mở từng tầng để đi sâu hơn.</p><div class="skill-tree-meta"><span>🧙 '+pEsc(cls[0])+'</span><span>✨ Lõi '+totalCore+'/'+core.length+'</span><span>🌿 RPG '+totalRpg+'/'+TR.filter(n=>n[7]<99).length+'</span><span>🧬 Tiến hóa '+totalExtra+'/15</span><span>🪙 '+(S.gold||0)+' vàng</span></div></header>'+map+'<div class="skill-map-footer">Tiến trình cũ được giữ nguyên. Các node đã mở vẫn có hiệu lực; node tiếp theo mở theo từng nhánh, không cần học lại từ đầu.</div></section>';
 };
 window.unlockSkillRoot=function(){if(S.skillTreeRoot||Number(S.gold||0)<100)return;S.gold-=100;S.skillTreeRoot=true;save();window.unifiedSelectedSkill='pw';char()};
 window.unifiedSelectedSkill=window.unifiedSelectedSkill||'pw';
 window.selectUnifiedSkill=function(id){window.unifiedSelectedSkill=id;const y=scrollY;char();scrollTo(0,y)};
  window.selectUnifiedBranch=function(g){window.unifiedBranch=g;const gi=['atk','def','study','resource','luck','forge','elem'].indexOf(g),first=gi>=0?(TR.find(n=>n[7]===gi)||[])[0]:g+'1';selectUnifiedSkill(first)};
  const treeCss=document.createElement('style');treeCss.textContent='.st-map{margin:14px 0;padding:14px;border-radius:18px;background:#111c30;color:#eef3ff}.st-map h4{margin:18px 0 8px;color:#f2d99f}.st-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.st-map .st-node{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:10px;text-align:left;border:2px solid #3a4a68;border-radius:14px;background:#182742;color:#eef3ff;opacity:.7}.st-map .st-node.on{border-color:var(--c);opacity:1}.st-map .st-node.sel{outline:3px solid #fff0ae;opacity:1}.st-node .ic{text-decoration:none;display:inline-block;font-size:22px;width:36px;text-align:center;color:var(--c)}.st-node small{display:block;opacity:.75}.st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.st-map .st-tabs button{margin:0;padding:8px 10px;border-radius:20px;border:1px solid var(--c);background:transparent;color:#eef3ff}.st-map .st-tabs button.sel{background:var(--c);color:#101a2e;font-weight:800}.st-chain{max-width:460px;margin:auto}.st-chain>.st-node+.st-node,.st-chain>.skill-map-detail+.st-node{margin-top:18px;position:relative}.st-chain>.st-node:not(:first-child):before{content:"";position:absolute;left:27px;top:-20px;height:18px;border-left:3px solid var(--c)}.st-map .skill-map-detail{margin:8px 0;flex-direction:column;align-items:stretch}';document.head.appendChild(treeCss);
 window.upUnifiedTree=function(id){if(!S.skillTreeRoot&&!TR.some(n=>Number(S.sx[n[0]]||0)>0))return;const n=TR.find(v=>v[0]===id),lv=Number(S.sx[id]||0),cost=Math.round(35*(lv+1)*(lv+1)*(1-.05*X('cut')));if(!n||lv>=n[4]||Number(S.lv||0)<n[8]||(n[5]&&!(Number(S.sx[n[5]]||0)>0))||Number(S.gold||0)<cost)return;S.gold-=cost;S.sx[id]=lv+1;save();window.unifiedSelectedSkill=id;char()};
 const oldUnifiedCore=window.up;window.upUnifiedCore=function(i){if(!S.skillTreeRoot&&!TR.some(n=>Number(S.sx[n[0]]||0)>0)&&!Object.keys(treeData()).some(k=>treeData()[k]))return;if(typeof oldUnifiedCore==='function')oldUnifiedCore(i);char()};
 window.skillTreeScr=function(){if(typeof window.char==='function'){window.char();const slot=app.querySelector('.character-skill-tree-slot');if(slot){slot.innerHTML=renderCharacterSkillTree();slot.scrollIntoView({behavior:'smooth',block:'start'})}}};
 // The tree belongs inside Character, not in a separate sidebar destination.
 const oldChar=window.char;
 if(typeof oldChar==='function')window.char=function(){
  oldChar();
  // Remove the original standalone four-skill list; its upgrades are rendered in the unified tree below.
  const legacy=Array.from(app.querySelectorAll('.c')).find(card=>{const h=card.querySelector('h2');return h&&h.textContent.trim()==='Cây kỹ năng'});
  if(legacy)legacy.remove();
  const oldTreeButton=app.querySelector('button[onclick="tree()"]');if(oldTreeButton){oldTreeButton.setAttribute('onclick','skillTreeScr()');oldTreeButton.textContent='🌌 Cây kỹ năng hợp nhất';}
  const area=app.querySelector('#tp');
  if(area){
   let slot=app.querySelector('.character-skill-tree-slot');
   if(!slot){slot=document.createElement('div');slot.className='character-skill-tree-slot';area.insertAdjacentElement('afterend',slot)}
   slot.innerHTML=renderCharacterSkillTree();
  }
 };
 const oldHome=window.home;
 if(typeof oldHome==='function')window.home=function(){oldHome();const hero=app.querySelector('.game-home-hero');if(hero&&!hero.parentElement.querySelector('.skill-tab-shortcut'))hero.insertAdjacentHTML('afterend','<button class="skill-tab-shortcut" onclick="char();setTimeout(()=>document.querySelector(\'.character-skill-tree-slot\')?.scrollIntoView({behavior:\'smooth\'}),50)"><span style="font-size:27px">🌌</span><span><strong>Nhân vật · Cây kỹ năng</strong><small>Phát triển sức mạnh nhân vật</small></span><b style="margin-left:auto">›</b></button>')};
 // Skill tree passives feed into the existing online score calculation.
 const oldQuestion=window.partyQuestion;
 if(typeof oldQuestion==='function')window.partyQuestion=function(){oldQuestion();try{const d=treeData(),extra=(d.mind1?1:0)+(d.mind2?2:0)+(d.mind3?3:0)+(d.time1?1:0)+(d.time2?2:0)+(d.time3?3:0);if(typeof PARTY!=='undefined'&&PARTY&&PARTY.state==='play')PARTY.skillBonus=(PARTY.skillBonus||0)+extra}catch(e){}};
 // Add modes to the host selector; all modes still share the room's seeded question set.
 const oldLobby=window.partyLobbyDraw;
 if(typeof oldLobby==='function')window.partyLobbyDraw=function(){oldLobby();try{const sel=document.getElementById('pmode');if(!sel)return;const current=PARTY.mode||'duel';[['sprint','⚡ Tốc Chiến · 10 câu / 12 giây'],['marathon','🏃 Marathon · 20 câu'],['focus','🧩 Thử Thách · 15 câu / 30 giây']].forEach(([v,t])=>{if(!sel.querySelector('option[value="'+v+'"]'))sel.add(new Option(t,v))});sel.value=current}catch(e){}};
 const oldLaunch=window.partyLaunch;
 if(typeof oldLaunch==='function')window.partyLaunch=async function(){
  if(!PARTY||!PARTY.host||PARTY.state!=='lobby')return;
  const m=PARTY.mode||'duel',cfg=PARTY.settings||(PARTY.settings={count:10,seconds:20});
  if(m==='sprint'){cfg.count=10;cfg.seconds=12}
  if(m==='marathon'){cfg.count=20;cfg.seconds=20}
  if(m==='focus'){cfg.count=15;cfg.seconds=30}
  return oldLaunch();
 };
 // The original round flow had a fixed 10-question stop; honor the synchronized mode settings.
})();


/* ===== PERFORMANCE POLISH: LIGHTWEIGHT MOTION ===== */
(function(){
 const st=document.createElement('style');st.id='world-performance-polish';
 st.textContent=`
  /* Keep the atmosphere, but avoid large blurred layers and repaint-heavy star scrolling. */
  #world-nebula{inset:0!important;filter:none!important;opacity:.62!important;contain:strict;will-change:transform;animation:nebulaDriftLite 36s ease-in-out infinite alternate!important;background:radial-gradient(ellipse at 14% 22%,#4f8d9a20,transparent 34%),radial-gradient(ellipse at 82% 24%,#8064c522,transparent 34%),radial-gradient(ellipse at 55% 88%,#d29a5718,transparent 38%)!important}
  #world-nebula:before,#world-nebula:after{inset:-3%!important;background-size:420px 360px!important;will-change:transform,opacity;animation:starDriftLite 90s linear infinite!important}
  #world-nebula:after{animation-duration:130s!important}
  @keyframes nebulaDriftLite{0%{transform:translate3d(-.5%,0,0)}100%{transform:translate3d(.5%,.4%,0)}}
  @keyframes starDriftLite{from{transform:translate3d(0,0,0)}to{transform:translate3d(18px,12px,0)}}
  .skill-tree-hero:after{animation-duration:14s!important}
  .skill-node,.look-pick,.daily-card button{transition:transform .16s ease,border-color .16s ease,background-color .16s ease!important}
  .skill-node:hover,.look-pick:hover{transform:translate3d(0,-2px,0)!important;box-shadow:0 5px 14px #142a3c18!important}
  .skill-node.unlocked{box-shadow:0 0 0 1px #c49a5122!important}
  @media(max-width:760px){#world-nebula{opacity:.38!important}#world-nebula:before,#world-nebula:after{background-size:520px 440px!important}}
  @media(prefers-reduced-motion:reduce){
   #world-nebula,#world-nebula:before,#world-nebula:after,.skill-tree-hero:after{animation:none!important;will-change:auto!important}
   .skill-node,.look-pick,.daily-card button{transition:none!important}
  }
 `;
 document.head.appendChild(st);
 // Pause decorative motion when the page is backgrounded to save CPU and battery.
 const syncMotion=()=>{document.documentElement.classList.toggle('world-page-hidden',document.hidden)};
 syncMotion();document.addEventListener('visibilitychange',syncMotion,{passive:true});
})();

/* Chỉ số nhân vật dùng cho mọi chế độ PvP: sát thương = ATK - nửa DEF đối thủ (tối thiểu 5% HP đối thủ). */
const myStats=()=>({pHp:Math.max(1,Math.round(mhp())),pAtk:Math.round(atk()),pDef:Math.round(def())});
const readStats=pr=>({hp:Math.max(1,Number(pr&&pr.pHp)||100),atk:Number(pr&&pr.pAtk)||20,def:Number(pr&&pr.pDef)||0});
const hitDmg=(a,t)=>Math.max(Math.ceil(t.hp*.05),Math.round(a.atk-t.def*.5));
const hpBar=(label,hp,st)=>{const pc=Math.max(0,Math.min(100,hp/st.hp*100));return '<div style="margin:8px 0"><b>'+label+': '+hp+'/'+st.hp+' HP</b> <small>⚔️ '+st.atk+' · 🛡️ '+st.def+'</small><div style="height:14px;border-radius:8px;background:#8884;overflow:hidden"><div style="height:100%;width:'+pc+'%;background:'+(pc>40?'#35b46a':'#e0524d')+'"></div></div></div>'};

/* ===== Chờ đủ điểm cả phòng + PvP sinh tử (trả lời đúng nhanh hơn thì đánh vào máu đối thủ) ===== */
(function(){
 const nameOf=p=>pEsc((p&&p.presence&&p.presence.partyNick)||'Người chơi');
 const send=d=>PARTY&&PARTY.room.emit('party',d).catch(()=>setTimeout(()=>PARTY&&PARTY.room.emit('party',d).catch(()=>{}),800));

 /* Màn kết quả chỉ chốt khi mọi người trong phòng đã làm xong. */
 const showResult=partyFinish;
 partyFinish=function(){
  const P=PARTY;if(!P)return;clearInterval(P.timer);clearInterval(P.waitIv);P.state='result';
  P.room.presence({partyScore:P.score,partyI:P.qs.length,partyDone:1,partyRound:P.round}).catch(()=>{});
  const done=p=>p.presence.partyDone===1&&p.presence.partyRound===P.round;
  const finish=()=>{clearInterval(P.waitIv);if(PARTY===P&&P.state==='result')showResult()};
  const tick=()=>{
   if(PARTY!==P||P.state!=='result')return clearInterval(P.waitIv);
   const ps=partyMembers();if(ps.every(done))return finish();
   const list=document.querySelector('#pwait');
   if(list)list.innerHTML=ps.map(p=>'<div class=row><b>'+nameOf(p)+'</b><span>'+(done(p)?(p.presence.partyScore||0)+' điểm ✓':'đang làm câu '+((p.presence.partyI||0)+1))+'</span></div>').join('');
  };
  app.innerHTML=H()+'<div class=c><h2>⏳ Bạn đã xong: '+P.score+' điểm</h2><p class=mu>Đang chờ mọi người làm xong…</p><div id=pwait></div><button id=pnow>Xem điểm ngay</button><button onclick="partyLeave()">Rời phòng</button></div>';
  document.querySelector('#pnow').onclick=finish;
  P.waitIv=setInterval(tick,400);tick();
 };

 /* ----- Chiến đấu trong phòng: 'pvp' (2 người) và 'target' (2–6, chọn mục tiêu) ----- */
 const FIGHT=['pvp','target'];
 const alive=()=>Object.keys(PARTY.hp).filter(id=>PARTY.hp[id]>0);
 const lock=()=>document.querySelectorAll('.o,#panswer,#panswer+button').forEach(b=>b.disabled=true);
 const note=t=>{const n=document.querySelector('#pvpnote');if(n)n.innerHTML=t};
 const bars=()=>Object.keys(PARTY.hp).map(id=>hpBar(id===PARTY.me?'❤️ Bạn':'💀 '+PARTY.names[id],PARTY.hp[id],PARTY.st[id])).join('');
 const redraw=()=>{const h=document.querySelector('#pvphp');if(h)h.innerHTML=bars()};
 function pvpStart(seed,mode,subject,settings){
  const P=PARTY,ps=partyMembers();if(ps.length<2)return;
  P.mode=mode;P.round=seed;P.state='pvp';P.seconds=(settings&&settings.seconds)||20;
  P.settings={count:30,seconds:P.seconds};P.qs=partyQuestions(seed,subject);P.settings.count=10;
  if(!P.qs.length){P.state='lobby';return partyLobbyDraw()}
  P.me=ps.find(p=>p.isMe).peer;P.names={};P.hp={};P.st={};ps.forEach(p=>{P.names[p.peer]=nameOf(p);P.st[p.peer]=readStats(p.presence);P.hp[p.peer]=P.st[p.peer].hp});
  P.turn=0;P.log={};P.note='Ai trả lời đúng trước sẽ ra đòn!';
  P.room.presence({partyDone:1,partyRound:seed}).catch(()=>{});
  clearInterval(P.watch);
  P.watch=setInterval(()=>{
   if(PARTY!==P||P.state!=='pvp')return clearInterval(P.watch);
   const here=new Set(partyMembers().map(p=>p.peer)),gone=alive().filter(id=>!here.has(id));
   if(!gone.length)return;
   gone.forEach(id=>P.hp[id]=0);redraw();
   if(alive().length<2)return pvpEnd('Đối thủ đã rời trận.');
   pvpResolve();
  },700);
  pvpQuestion();
 }
 function pvpQuestion(){
  const P=PARTY;if(!P||P.state!=='pvp')return;
  const q=P.qs[P.turn%P.qs.length],k=kd(q),out=P.hp[P.me]<=0;P.answered=out;P.locked=false;P.choosing=null;P.t0=Date.now();
  const a=k==='c'?q[3].map((v,i)=>'<button class=o onclick="pvpAnswer('+i+')">'+pEsc(v)+'</button>').join(''):'<input id=panswer autocomplete=off placeholder="Nhập đáp án" onkeydown="if(event.key===\'Enter\')pvpAnswer(this.value)"><button class=b onclick="pvpAnswer(document.querySelector(\'#panswer\').value)">Trả lời</button>';
  app.innerHTML=H()+'<div class=c><div id=pvphp>'+bars()+'</div><p class=mu id=pvpnote>'+(out?'Bạn đã gục, đang xem trận đấu.':P.note)+'</p><div class=row><small>'+pEsc(SJ[q[0]][0])+'</small><span>Câu '+(P.turn+1)+' · <span id=ptimer>'+P.seconds+'</span>s</span></div><div class=q>'+pEsc(q[2])+'</div>'+a+'<p><button onclick="partyLeave()">Rời trận</button></p></div>';
  if(out)lock();
  clearInterval(P.timer);
  P.timer=setInterval(()=>{
   if(PARTY!==P||P.state!=='pvp')return clearInterval(P.timer);
   const left=P.seconds-(Date.now()-P.t0)/1000,e=document.querySelector('#ptimer');
   if(e)e.textContent=Math.max(0,Math.ceil(left));
   if(left<=0)pvpAnswer(null);
  },200);
  pvpResolve();
 }
 window.pvpAnswer=function(v){
  const P=PARTY;if(!P||P.state!=='pvp'||P.answered||P.locked)return;
  P.answered=true;clearInterval(P.timer);
  const q=P.qs[P.turn%P.qs.length],ok=v!==null&&(kd(q)==='c'?v===q[4]:fz(v,q[4])>=1);
  lock();note(ok?'✔ Đúng! Đang xem ai nhanh hơn…':'✘ Chưa đúng, chờ người khác…');
  send({type:'pvp',round:P.round,turn:P.turn,ok});
 };
 /* Máy chủ chuyển tin cho mọi người theo cùng một thứ tự, nên các máy tính ra cùng một kết quả. */
 function pvpResolve(){
  const P=PARTY;if(!P||P.state!=='pvp'||P.locked)return;
  const L=P.log[P.turn]||[],live=alive(),first=L.find(x=>x.ok&&live.includes(x.peer));
  if(!first){
   if(!live.every(id=>L.some(x=>x.peer===id&&'ok' in x)))return;
   return pvpNext('Không ai trả lời đúng, không ai mất máu.');
  }
  const foes=live.filter(id=>id!==first.peer);
  const pick=L.find(x=>x.peer===first.peer&&foes.includes(x.target));
  const target=foes.length===1?foes[0]:pick&&pick.target;
  if(!target){
   if(P.choosing===first.peer)return;
   P.choosing=first.peer;clearInterval(P.timer);lock();
   if(first.peer!==P.me)return note('⚡ '+P.names[first.peer]+' nhanh nhất, đang chọn mục tiêu…');
   const turn=P.turn,round=P.round,hit=id=>send({type:'pvp',round,turn,target:id});
   note('⚡ Chọn mục tiêu: '+foes.map(id=>'<button class=b data-t="'+pEsc(id)+'">'+P.names[id]+'</button>').join(''));
   document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>hit(b.dataset.t));
   setTimeout(()=>{if(PARTY===P&&P.state==='pvp'&&P.round===round&&P.turn===turn&&!P.locked)hit(foes[0])},8000);
   return;
  }
  const dmg=hitDmg(P.st[first.peer],P.st[target]);P.hp[target]=Math.max(0,P.hp[target]-dmg);
  const who=id=>id===P.me?'Bạn':P.names[id];
  pvpNext('⚔️ '+who(first.peer)+' đánh '+who(target)+', trừ '+dmg+' HP.');
 }
 function pvpNext(text){
  const P=PARTY,round=P.round;P.locked=true;P.note=text;clearInterval(P.timer);lock();redraw();note(text);
  setTimeout(()=>{
   if(PARTY!==P||P.state!=='pvp'||P.round!==round)return;
   if(alive().length<2)return pvpEnd();
   P.turn++;pvpQuestion();
  },1500);
 }
 function pvpEnd(why){
  const P=PARTY,won=P.hp[P.me]>0;P.state='result';clearInterval(P.timer);clearInterval(P.watch);
  app.innerHTML=H()+'<div class=c><h2>'+(won?'🏆 Bạn thắng!':'💀 Bạn đã gục ngã')+'</h2>'+(why?'<p>'+why+'</p>':'')+bars()+'<button class=b onclick="partyLobbyAgain()">Về phòng</button><button onclick="partyLeave()">Rời phòng</button></div>';
 }

 const enter=partyEnter;
 partyEnter=async function(c,h){
  await enter(c,h);const P=PARTY;if(!P||P.pvpOn)return;
  P.room.presence(myStats()).catch(()=>{});
  P.pvpOn=P.room.on('party',m=>{
   const d=m.data||{};if(PARTY!==P||d.type!=='pvp'||d.round!==P.round)return;
   (P.log[d.turn]=P.log[d.turn]||[]).push(typeof d.target==='string'?{peer:m.peer,target:d.target}:{peer:m.peer,ok:d.ok===true});
   pvpResolve();
  });
 };
 const start=partyStart;
 partyStart=function(seed,mode,subject,settings){
  if(!PARTY||PARTY.state!=='lobby')return;
  if(FIGHT.includes(mode))return pvpStart(seed,mode,subject==null?'all':subject,settings);
  PARTY.round=seed;return start(seed,mode,subject,settings);
 };
 const launch=partyLaunch;
 partyLaunch=async function(){
  if(!PARTY||!PARTY.host||PARTY.state!=='lobby')return;
  if(!FIGHT.includes(PARTY.mode))return launch();
  const ps=partyMembers();
  const mode=PARTY.mode;
  if(mode==='pvp'&&ps.length!==2)return alert('PvP cần đúng 2 người trong phòng.');
  if(ps.length<2)return alert('Cần ít nhất 2 người.');
  if(ps.some(p=>!p.isMe&&p.presence.partyDone===1))return alert('Có người chưa bấm "Về phòng".');
  const seed=Math.floor(Math.random()*2e9)+1,subject=PARTY.subject==null?'all':PARTY.subject,settings={count:10,seconds:(PARTY.settings&&PARTY.settings.seconds)||20};
  try{await PARTY.room.emit('party',{type:'start',seed,mode,subject,settings});partyStart(seed,mode,subject,settings)}
  catch(e){alert('Không gửi được lệnh bắt đầu. Hãy thử lại.')}
 };
 const draw=partyLobbyDraw;
 partyLobbyDraw=function(){
  const mode=PARTY&&PARTY.mode;draw();
  if(!PARTY||PARTY.state!=='lobby')return;
  const sel=document.querySelector('#pmode');
  if(sel){if(!sel.querySelector('option[value=pvp]')){sel.add(new Option('❤️ PvP sinh tử · đúng nhanh hơn thì đánh (2 người)','pvp'),0);sel.add(new Option('🎯 Chiến đấu · nhanh nhất chọn mục tiêu (2–6 người)','target'),1)}if(FIGHT.includes(mode))PARTY.mode=mode;if(![...sel.options].some(o=>o.value===PARTY.mode))PARTY.mode='duel';sel.value=PARTY.mode}
  /* Ẩn kiểu "chiến đấu" cũ (máu không đồng bộ), đã thay bằng PvP ở trên. */
  const gm=document.querySelector('#gm');
  if(gm){PARTY.gameMode='quiz';gm.closest('label').style.display='none';const note=document.querySelector('#room-settings p.mu');if(note)note.remove()}
 };
})();

/* ===== Đấu rank PvP máu (ON.qv=2). ON.qv=1 là đấu rank tính điểm như cũ. ===== */
(function(){
 const lock=()=>document.querySelectorAll('.o,#fi,#fi+button').forEach(b=>b.disabled=true);
 const set=mtSet;
 mtSet=function(m){
  set(m);const M=OM;M.pvp=ON.qv===2;if(!M.pvp)return;
  let qs=M.qs,ord=M.ord;['b','c'].forEach(x=>{set(m+x);qs=qs.concat(M.qs);ord=ord.concat(M.ord)});
  M.pool=qs;M.pord=ord;M.qs=[];M.ord=[];M.st=null;M.nr.presence(myStats()).catch(()=>{});M.log={};M.note='Ai trả lời đúng trước sẽ ra đòn!';
  M.nr.on('pvp',msg=>{const d=msg.data||{};(M.log[d.turn]=M.log[d.turn]||[]).push({me:!!msg.isMe,ok:d.ok===true});resolve(M)});
 };
 const bars=M=>hpBar('❤️ Bạn',M.hp,M.st)+hpBar('💀 '+esc(M.opp.nick),M.ohp,M.ost);
 const ask=mtQ;
 mtQ=function(){
  const M=OM;if(!M||!M.pvp)return ask();
  if(!M.st){const o=mtOpp();M.st=readStats(myStats());M.ost=readStats(o&&o.presence);M.hp=M.st.hp;M.ohp=M.ost.hp}
  const n=M.i%M.pool.length,q=M.pool[n],k=kd(q);
  M.qs[M.i]=q;M.ord[M.i]=M.pord[n];M.locked=false;M.answered=false;M.t0q=Date.now();M.T=k==='f'?25:20;
  const a=k==='c'?M.ord[M.i].map(j=>'<button class=o onclick="rpvpAnswer('+j+')">'+q[3][j]+'</button>').join(''):'<input id=fi autocomplete=off placeholder="Nhập đáp án" onkeydown="if(event.key===\'Enter\')rpvpAnswer(this.value)"><button class=b onclick="rpvpAnswer(document.querySelector(\'#fi\').value)">Trả lời</button>';
  app.innerHTML=H()+'<div class=c><div id=rhp>'+bars(M)+'</div><p class=mu id=rnote>'+M.note+'</p><div class=row><small>'+SJ[q[0]][0]+'</small><span>Câu '+(M.i+1)+' · <span id=mtt>'+M.T+'</span>s</span></div><div class=q>'+q[2]+'</div>'+a+'</div>';
  if(k==='f'&&typeof addMathPad==='function')addMathPad('fi');
  clearInterval(M.qt);
  M.qt=setInterval(()=>{const l=M.T-(Date.now()-M.t0q)/1000,e=document.querySelector('#mtt');if(e)e.textContent=Math.max(0,Math.ceil(l));if(l<=0)rpvpAnswer(null)},250);
  resolve(M);
 };
 window.rpvpAnswer=function(v){
  const M=OM;if(!M||!M.pvp||M.fin||M.state!=='play'||M.answered||M.locked)return;
  M.answered=true;clearInterval(M.qt);
  const q=M.qs[M.i],k=kd(q),ok=v!==null&&(k==='c'?v===q[4]:fz(v,q[4])>=1);
  M.ok[M.i]=ok;M.gv[M.i]=v===null?'(hết giờ)':k==='c'?q[3][v]:v;
  lock();const n=document.querySelector('#rnote');if(n)n.textContent=ok?'✔ Đúng! Đang xem ai nhanh hơn…':'✘ Chưa đúng, chờ đối thủ…';
  const d={turn:M.i,ok};M.nr.emit('pvp',d).catch(()=>setTimeout(()=>M.nr.emit('pvp',d).catch(()=>{}),800));
 };
 function resolve(M){
  if(OM!==M||M.fin||M.state!=='play'||M.locked)return;
  const L=M.log[M.i]||[],hit=L.find(x=>x.ok);
  if(!hit&&!(L.some(x=>x.me)&&L.some(x=>!x.me)))return;
  M.locked=true;clearInterval(M.qt);lock();
  if(hit){const d=hit.me?hitDmg(M.st,M.ost):hitDmg(M.ost,M.st);if(hit.me)M.ohp=Math.max(0,M.ohp-d);else M.hp=Math.max(0,M.hp-d);M.note=hit.me?'⚔️ Bạn nhanh hơn! Đối thủ mất '+d+' HP.':'💥 Đối thủ nhanh hơn! Bạn mất '+d+' HP.'}
  else M.note='Cả hai đều sai, không ai mất máu.';
  const h=document.querySelector('#rhp'),n=document.querySelector('#rnote');if(h)h.innerHTML=bars(M);if(n)n.textContent=M.note;
  setTimeout(()=>{
   if(OM!==M||M.fin)return;
   if(M.hp<=0||M.ohp<=0){M.sc=M.hp;return mtResult(false,M.ohp)}
   M.i++;mtQ();
  },1500);
 }
})();

/* ===== Phòng riêng: chọn nhiều môn, câu theo từng môn, dừng xem kết quả mỗi câu, tính điểm rõ ràng ===== */
(function(){
 /* subject = 'all' hoặc chuỗi chỉ số môn, ví dụ "0,2,5". Cùng seed thì mọi máy ra cùng bộ câu. */
 partyQuestions=function(seed,subject){
  let x=seed>>>0;const rnd=()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296};
  const want=subject==null||subject==='all'?SJ.map((_,i)=>i):String(subject).split(',').map(Number);
  const n=(PARTY&&PARTY.settings&&PARTY.settings.count)||10,seen=new Set();
  const pools=want.map(s=>Q.filter(q=>q&&q[0]===s&&q.st!=='p'&&q.st!=='x'&&['c','f'].includes(kd(q))));
  const picked=pools.map(()=>[]),order=want.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  let total=0,more=true;
  while(total<n&&more){more=false;for(const k of order){
   const p=pools[k];let q=null;
   while(p.length&&!q){const c=p.splice(Math.floor(rnd()*p.length),1)[0],key=c.fam||c[2];if(!seen.has(key)){seen.add(key);q=c}}
   if(q&&total<n){picked[k].push(q);total++;more=true}
  }}
  return order.flatMap(k=>picked[k]);
 };

 const answer=partyAnswer;
 partyAnswer=function(v){
  const P=PARTY;if(!P||P.state!=='play'||P.pending)return;
  const now=Date.now();if(now<P.qStart)return; /* đang đếm 3-2-1 */
  P.pending=true;clearInterval(P.timer);
  const q=P.qs[P.i],k=kd(q),left=Math.max(0,P.qLimit-(now-P.qStart)/1000);
  const ok=v!==null&&(k==='c'?v===q[4]:fz(v,q[4])>=1),speed=Math.ceil(10*Math.min(1,left/P.qLimit)),bonus=P.skillBonus||0;
  const btns=document.querySelectorAll('.c .o');
  btns.forEach((b,i)=>{b.disabled=true;if(i===q[4])b.style.cssText+=';background:#2f9e5b;color:#fff';else if(i===v)b.style.cssText+=';background:#d64545;color:#fff'});
  document.querySelectorAll('#panswer,#panswer+button').forEach(b=>b.disabled=true);
  const el=document.querySelector('.q');
  if(el)el.insertAdjacentHTML('afterend','<p class=fb><b>'+(ok?'✔ Đúng! +'+(10+speed+bonus)+' điểm (đúng 10 · nhanh '+speed+(bonus?' · kỹ năng '+bonus:'')+')':(v===null?'⏰ Hết giờ':'✘ Sai')+' · +0 điểm. Đáp án: '+pEsc(String(k==='c'?q[3][q[4]]:q[4][0])))+'</b></p>');
  setTimeout(()=>{
   if(PARTY!==P)return;P.pending=false;if(P.state!=='play')return;
   /* Điểm nhanh tính theo lúc bấm, không tính thời gian xem đáp án. */
   P.speed=speed;P.qStart+=Date.now()-now;answer(v);
  },1500);
 };
 /* Hàm chấm gốc: đổi điểm nhanh sang tỉ lệ theo thời gian mỗi câu. */
 const start=partyStart;
 partyStart=function(seed,mode,subject,settings){if(PARTY&&PARTY.state==='lobby')PARTY.pending=false;return start(seed,mode,subject,settings)};

 const draw=partyLobbyDraw;
 partyLobbyDraw=function(){
  draw();if(!PARTY||PARTY.state!=='lobby'||!PARTY.host)return;
  const old=document.querySelector('#room-settings');if(old)old.remove(); /* bảng cài đặt bị trùng */
  const sel=document.querySelector('#psubject');if(!sel||document.querySelector('#psubs'))return;
  const chosen=PARTY.subject==null||PARTY.subject==='all'?[]:String(PARTY.subject).split(',');
  const box=document.createElement('fieldset');box.id='psubs';box.style.cssText='margin:10px 0;border:1px solid var(--ln);border-radius:12px;padding:10px';
  box.innerHTML='<legend><b>Môn học (chọn nhiều được, không chọn = tất cả)</b></legend>'+SJ.map((v,i)=>'<label style="display:inline-block;margin:6px 12px 6px 0"><input type=checkbox value="'+i+'"'+(chosen.includes(String(i))?' checked':'')+'> '+pEsc(v[0])+'</label>').join('');
  box.onchange=()=>{const c=[...box.querySelectorAll('input:checked')].map(e=>e.value);PARTY.subject=c.length?c.join(','):'all'};
  const label=sel.closest('label');label.parentElement.before(box);label.style.display='none';sel.remove();
 };
})();

/* ===== Phòng riêng: tối đa 20 điểm/câu; phòng chờ không nhấp nháy khi có người vào ===== */
(function(){
 const question=partyQuestion;
 partyQuestion=function(){
  question();if(!PARTY||PARTY.state!=='play')return;
  PARTY.skillBonus=0; /* không cộng điểm kỹ năng: ai cũng tối đa 10 đúng + 10 nhanh */
  app.querySelectorAll('.c p.mu').forEach(p=>{if(/kỹ năng class/i.test(p.textContent))p.remove()});
 };
 const css=document.createElement('style');css.textContent='.lobby-still,.lobby-still *,.lobby-still *:before,.lobby-still *:after{animation:none!important;transition:none!important}';
 document.head.appendChild(css);
 const draw=partyLobbyDraw;let wait=null,last='';
 const shown=()=>{const c=app.querySelector('.c');return !!(c&&PARTY&&c.dataset.lobby===PARTY.code)};
 const sign=()=>JSON.stringify([PARTY.code,PARTY.mode,PARTY.subject,PARTY.settings,PARTY.ready,partyMembers().map(p=>[p.peer,p.presence])]);
 function paint(){
  if(!PARTY||PARTY.state!=='lobby')return;
  const again=shown(),y=window.scrollY;
  app.classList.toggle('lobby-still',again);
  draw();
  const c=app.querySelector('.c');if(c)c.dataset.lobby=PARTY.code;
  if(again)window.scrollTo(0,y);
  last=sign();
 }
 /* Một người vào phòng gửi vài cập nhật liền nhau: gộp lại và chỉ vẽ một lần. */
 partyLobbyDraw=function(){
  if(!PARTY||PARTY.state!=='lobby')return;
  clearTimeout(wait);
  if(!shown())return paint();
  wait=setTimeout(()=>{if(PARTY&&PARTY.state==='lobby'&&shown()&&sign()!==last)paint()},250);
 };
 const start=partyStart;
 partyStart=function(seed,mode,subject,settings){clearTimeout(wait);app.classList.remove('lobby-still');return start(seed,mode,subject,settings)};
 const leave=partyLeave;
 partyLeave=function(silent){clearTimeout(wait);app.classList.remove('lobby-still');return leave(silent)};
})();

/* ===== Ô tiến độ trong phòng: cập nhật trực tiếp; của mình lấy ngay tại máy ===== */
(function(){
 function chips(){
  if(!PARTY||PARTY.state!=='play')return;
  const box=app.querySelector('.arena-mini');if(!box)return;
  const n=PARTY.qs.length;
  box.innerHTML=partyMembers().map(p=>{
   const i=p.isMe?PARTY.i:Number(p.presence.partyI)||0;
   return '<span>'+pEsc(p.presence.partyAvatar||p.presence.partyAv||'🧙')+' '+pEsc(p.presence.partyNick||'Người chơi')+' · '+(i>=n?'✓ xong':'câu '+(i+1)+'/'+n)+'</span>';
  }).join('');
 }
 const question=partyQuestion;partyQuestion=function(){question();chips()};
 const progress=partyProgress;partyProgress=function(){progress();chips()};
})();

/* ===== Mở rộng cây kỹ năng: kỹ năng cấp II và nút tiến hóa có hiệu ứng thật ===== */
(function(){
 const add=[
  ['p2','Sức mạnh II','atk','sword',5,'tw','+6% sát thương',0,10,6,'%'],['c2','Bạo kích II','crit','star',5,'p2','+2% tỉ lệ chí mạng',0,12,2,'%'],['d2','Chí mạng sâu II','cdm','flame',5,'c2','+8% sát thương chí mạng',0,14,8,'%'],
  ['h2','Sinh lực II','hp','heart',5,'wr','+6% HP tối đa',1,10,6,'%'],['a2','Giáp thép II','arm','shield',5,'h2','+1 DEF',1,12,1,''],['r2','Hồi phục II','rec','drop',5,'a2','Hồi 3% HP sau mỗi quái hạ',1,14,3,'%'],
  ['q2','Tư duy nhanh II','qk','bolt',5,'ex','+5% sát thương khi trả lời nhanh',2,9,5,'%'],['m2','Trí nhớ II','mem','book',5,'q2','+2% sát thương mỗi bậc combo',2,11,2,'%'],['f2','Tập trung II','foc','gem',5,'m2','+6% sát thương câu khó',2,13,6,'%'],
  ['g2','Thương nhân II','gold','coin',5,'en','+6% vàng',3,9,6,'%'],['o2','Thu thập II','ore','rock',5,'g2','+8% cơ hội rơi thêm quặng',3,11,8,'%'],['t2','Tiết kiệm II','cut','gem',5,'o2','−5% chi phí nâng cấp',3,13,5,'%']
 ];
 add.forEach(n=>{if(!TR.some(v=>v[0]===n[0]))TR.push(n)});
 /* 15 nút "nhánh tiến hóa" trước đây không có tác dụng: mỗi nút cộng 1 cấp của một kỹ năng RPG tương ứng. */
 const FX={mind1:'qk',mind2:'foc',mind3:'mem',mind4:'atk',mind5:'fin',time1:'qk',time2:'qk',time3:'twi',time4:'crit',time5:'en',will1:'hp',will2:'arm',will3:'rec',will4:'shl',will5:'wrg'};
 const NAME={qk:'Tư duy nhanh',foc:'Tập trung',mem:'Trí nhớ',atk:'Sức mạnh',fin:'Kết liễu',twi:'Liên hoàn kích',crit:'Bạo kích',en:'Linh khí',hp:'Sinh lực',arm:'Giáp thép',rec:'Hồi phục',shl:'Khiên đầu trận',wrg:'Kiên cố'};
 Object.keys(FX).forEach(id=>{
  if(!TR.some(v=>v[0]==='hx_'+id))TR.push(['hx_'+id,'','' +FX[id],'star',1,null,'',99,1,1,'']);
  const node=(window.__branches||[]).flatMap(b=>b.nodes).find(n=>n.id===id);
  if(node)node.desc='Có hiệu lực như +1 cấp '+NAME[FX[id]]+' (kỹ năng RPG)';
 });
 const sync=()=>{try{const d=treeData();S.sx=S.sx||{};Object.keys(FX).forEach(id=>{S.sx['hx_'+id]=d[id]?1:0})}catch(e){}};
 const buy=window.buyTreeNode;window.buyTreeNode=function(id){buy(id);sync()};
 const fx=fix;fix=function(){fx();sync();S.deep=Array.isArray(S.deep)?S.deep:[];while(S.deep.length<SJ.length)S.deep.push(0)};
 const ini=init;init=function(o){sync();return ini(o)};
 const ch=window.char;window.char=function(){sync();return ch.apply(this,arguments)};
 sync();
})();

/* ===== Mã định danh cho câu hỏi chưa có (để thống kê và sổ tay lỗi sai không bị dồn chung) ===== */
(function(){
 const used=new Set(Q.filter(q=>q.id).map(q=>q.id));
 Q.forEach(q=>{if(q.id)return;let h=5381;for(const c of q[0]+'|'+q[2])h=((h<<5)+h+c.charCodeAt(0))>>>0;let id='U'+h.toString(36);while(used.has(id))id+='x';used.add(id);q.id=id});
})();

/* ===== Chặng mở rộng: 🌋 Vực sâu (sau Boss khu vực) và 🌌 Đỉnh cao (sau Vực sâu) — mỗi chặng 4 màn × 9 khu vực ===== */
(function(){
 const TIERS=[
  {k:'deep',name:'🌋 Vực sâu',off:14,mult:1,key:'deep',need:'hạ Boss khu vực này trước',ok:i=>(S.adv[i]||0)>=4,desc:'Quái mạnh hơn, câu hỏi vừa và khó. Mở sau khi hạ Boss khu vực.'},
  {k:'peak',name:'🌌 Đỉnh cao',off:30,mult:2.5,key:'peak',need:'chinh phục Vực sâu của khu vực này trước',ok:i=>(S.deep[i]||0)>=4,desc:'Chặng khó nhất: quái rất mạnh, toàn câu khó, thưởng gấp 2,5 lần. Mở sau khi chinh phục Vực sâu.'}
 ];
 const prog=t=>{S[t.key]=Array.isArray(S[t.key])?S[t.key]:[];while(S[t.key].length<SJ.length)S[t.key].push(0);return S[t.key]};
 window.deepScr=function(ti){
  ti=ti==null?(window.__tier||0):ti;window.__tier=ti;prog(TIERS[0]);prog(TIERS[1]);
  const t=TIERS[ti],dp=S[t.key];
  app.innerHTML=H()+'<button class=l onclick=map()>← Bản đồ</button><div class=c><h2>'+t.name+'</h2><div class=rw>'+TIERS.map((x,k)=>'<button class="'+(k===ti?'b':'')+'" onclick="deepScr('+k+')">'+x.name+' '+S[x.key].reduce((a,v)=>a+v,0)+'/36</button>').join('')+'</div><p class=mu>'+t.desc+'</p></div>'+
  SJ.map((j,i)=>{const op=t.ok(i),p=dp[i];
   return '<div class="c'+(op?'':' lk')+'"><b>'+j[1]+' '+j[2]+'</b> <small>'+(p>=4?'· Đã chinh phục':op?'· '+p+'/4':'· Khóa: '+t.need)+'</small><div class=rw>'+[0,1,2,3].map(k=>'<button class="b'+(k<p?' dn':'')+'" '+(op&&k<=p?'':'disabled')+' onclick="startD('+i+','+k+','+ti+')">'+(k==3?'👑 Boss':'Màn '+(k+1))+'</button>').join('')+'</div></div>';
  }).join('');
 };
 window.startD=function(i,j,ti){
  ti=ti==null?(window.__tier||0):ti;
  startA(i,j);if(!B||B.mode!=='a')return;
  B.hard=ti+1;B.L=1+i*4+j+TIERS[ti].off;
  drawMap();
 };
 const _dd=dd;dd=function(){if(B&&B.hard&&B.mode=='a'){const r=Math.random();return B.hard>=2||B.stg==3?3:(r<.4?3:2)}return _dd()};
 const _dm=drawMap;drawMap=function(){_dm.apply(this,arguments);if(B&&B.hard){const h=app.querySelector('h2');if(h&&!/Vực sâu|Đỉnh cao/.test(h.textContent))h.insertAdjacentHTML('beforeend',' · '+TIERS[B.hard-1].name)}};
 const _end=end;end=function(w,why){
  const D=B&&B.hard&&B.mode==='a'?{reg:B.reg,stg:B.stg,t:TIERS[B.hard-1]}:null;
  _end(w,why);
  if(!D)return;
  const dp=prog(D.t),first=w&&D.stg+1>dp[D.reg];
  if(w){
   if(first)dp[D.reg]=D.stg+1;
   const b=Math.round((first?(D.stg==3?400:150):50)*D.t.mult),ore=Math.round((first?(D.stg==3?6:2):1)*D.t.mult);
   gain(b,b,ore);save();
   const p=app.querySelector('.c p');if(p)p.insertAdjacentHTML('beforeend','<br>'+D.t.name+(first?' · lần đầu hoàn thành':' · hoàn thành')+': +'+Math.round(b*mul())+' vàng, +'+Math.round(b*mul())+' EXP, +'+ore+' quặng.');
  }
  app.querySelectorAll('button').forEach(x=>{if(/map\(\)/.test(x.getAttribute('onclick')||''))x.setAttribute('onclick','deepScr('+TIERS.indexOf(D.t)+')')});
 };
 const m=map;map=function(){m();const b=document.createElement('div');b.className='c';b.innerHTML='<button class=b onclick=deepScr(0)>🌋 Vực sâu</button> <button class=b onclick=deepScr(1)>🌌 Đỉnh cao</button> <small class=mu>72 màn khó</small>';const first=app.querySelector('.c');if(first)first.before(b);else app.appendChild(b)};
 const fx=fix;fix=function(){fx();prog(TIERS[0]);prog(TIERS[1])};
})();

/* ===== ⏱️ Ôn nhanh 60 giây và 📒 Sổ tay lỗi sai ===== */
(function(){
 const ok=q=>q&&q.st!=='p'&&q.st!=='x'&&['c','f'].includes(kd(q));
 const wrongList=()=>{S.wr=Array.isArray(S.wr)?S.wr:[];return S.wr.map(id=>Q.find(q=>q.id===id)).filter(ok)};
 const note=(q,good)=>{if(window.__markActive)window.__markActive();S.wr=Array.isArray(S.wr)?S.wr:[];S.qs=S.qs||{};const r=S.qs[q.id]||(S.qs[q.id]=[0,0,0]);r[0]=Date.now();
  if(good){r[1]++;S.wr=S.wr.filter(x=>x!==q.id)}else{r[2]++;if(!S.wr.includes(q.id))S.wr.push(q.id)}};
 const rnd=a=>a[Math.floor(Math.random()*a.length)];
 const html=(q,fn)=>{const k=kd(q);
  return '<div class=q>'+pEsc(q[2])+'</div>'+(k==='c'?q[3].map((v,i)=>'<button class=o onclick="'+fn+'('+i+')">'+pEsc(v)+'</button>').join(''):'<input id=taf autocomplete=off placeholder="Nhập đáp án" onkeydown="if(event.key===\'Enter\')'+fn+'(this.value)"><button class=b onclick="'+fn+'((document.querySelector(\'#taf\')||{}).value)">Trả lời</button>')};
 const right=(q,v)=>v!=null&&(kd(q)==='c'?v===q[4]:fz(v,q[4])>=1);
 const ansText=q=>String(kd(q)==='c'?q[3][q[4]]:q[4][0]);

 /* chọn môn */
 window.taScr=function(){
  const best=(S.taBest||0);
  app.innerHTML=H()+'<button class=l onclick=home()>← Menu</button><div class=c><h2>⏱️ Ôn nhanh 60 giây</h2><p class=mu>Trả lời càng nhiều câu càng tốt trong 60 giây. Chuỗi đúng liên tiếp được cộng thêm điểm. Câu sai được lưu vào Sổ tay lỗi sai. Kỷ lục của bạn: <b>'+best+'</b> điểm.</p><fieldset id=tasub style="border:1px solid var(--ln);border-radius:12px;padding:10px"><legend><b>Chọn môn (không chọn = tất cả)</b></legend>'+SJ.map((v,i)=>'<label style="display:inline-block;margin:6px 12px 6px 0"><input type=checkbox value='+i+'> '+pEsc(v[0])+'</label>').join('')+'</fieldset><p><button class=b onclick="taStart()">▶ Bắt đầu</button></p></div>';
 };
 let T=null;
 window.taStart=function(){
  const c=[...document.querySelectorAll('#tasub input:checked')].map(e=>+e.value),subs=c.length?c:SJ.map((_,i)=>i);
  const pool=Q.filter(q=>ok(q)&&subs.includes(q[0]));
  if(pool.length<10)return alert('Không đủ câu hỏi cho các môn đã chọn.');
  T={pool,seen:new Set(),score:0,streak:0,right:0,wrong:0,end:Date.now()+60000,timed:true,subs};taNext();
  clearInterval(T.iv);T.iv=setInterval(taTick,200);
 };
 function taTick(){
  if(!T||!T.timed)return;const left=Math.max(0,(T.end-Date.now())/1000),e=document.querySelector('#tatime');
  if(e)e.textContent=Math.ceil(left);
  if(left<=0)taEnd();
 }
 function taNext(){
  const fresh=T.pool.filter(q=>!T.seen.has(q));if(!fresh.length)T.seen.clear();
  const q=rnd(fresh.length?fresh:T.pool);T.seen.add(q);T.q=q;T.lock=false;
  app.innerHTML=H()+'<div class=c><div class=row><b>⏱️ <span id=tatime>'+Math.ceil(Math.max(0,(T.end-Date.now())/1000))+'</span>s</b><span>Điểm: <b>'+T.score+'</b> · Chuỗi: '+T.streak+'</span></div><small>'+pEsc(SJ[T.q[0]][0])+'</small>'+html(q,'taAns')+'</div>';
  const f=document.querySelector('#taf');if(f&&f.focus)f.focus();
 }
 window.taAns=function(v){
  if(!T||T.lock||!T.timed)return;T.lock=true;const q=T.q,good=right(q,v);note(q,good);
  if(good){T.streak++;T.right++;T.score+=10+Math.min(10,T.streak-1)*2}else{T.streak=0;T.wrong++}
  document.querySelectorAll('.c .o,#taf,#taf+button').forEach(b=>b.disabled=true);
  const c=document.querySelector('.c');
  if(c)c.insertAdjacentHTML('beforeend','<p class=fb><b>'+(good?'✔ Đúng!':'✘ Đáp án: '+pEsc(ansText(q)))+'</b></p>');
  setTimeout(()=>{if(T&&T.timed&&Date.now()<T.end)taNext();else taEnd()},good?350:1100);
 };
 function taEnd(){
  if(!T||!T.timed)return;T.timed=false;clearInterval(T.iv);
  const g=Math.min(T.right,30)*6,rec=T.score>(S.taBest||0);if(rec)S.taBest=T.score;
  gain(g,g,0);save();
  app.innerHTML=H()+'<div class=c><h2>⏱️ Hết giờ!</h2><p>Điểm: <b>'+T.score+'</b>'+(rec?' 🏆 <b>Kỷ lục mới!</b>':' · Kỷ lục: '+S.taBest)+'<br>Đúng: <b>'+T.right+'</b> · Sai: <b>'+T.wrong+'</b><br>Thưởng: +'+Math.round(g*mul())+' vàng, +'+Math.round(g*mul())+' EXP</p>'+(T.wrong?'<p class=mu>Các câu sai đã được lưu vào Sổ tay lỗi sai.</p>':'')+'<button class=b onclick=taScr()>Chơi lại</button><button onclick=notebookScr()>📒 Sổ tay lỗi sai</button><button onclick=home()>Menu</button></div>';
 }

 /* sổ tay lỗi sai */
 window.notebookScr=function(){
  const L=wrongList();
  app.innerHTML=H()+'<button class=l onclick=home()>← Menu</button><div class=c><h2>📒 Sổ tay lỗi sai</h2><p class=mu>Các câu bạn từng trả lời sai trong game. Trả lời đúng khi luyện lại thì câu đó được gỡ khỏi sổ.</p>'+(L.length?'<button class=b onclick=nbPractice()>🔁 Luyện lại '+Math.min(L.length,10)+' câu</button> <small>'+L.length+' câu trong sổ</small>':'<p>🎉 Sổ trống. Chưa có câu nào cần ôn lại.</p>')+'</div>'+
  L.slice(0,60).map(q=>'<div class=c><small>'+pEsc(SJ[q[0]][0])+'</small><div class=q>'+pEsc(q[2])+'</div><p>Đáp án: <b>'+pEsc(ansText(q))+'</b></p><p class=mu>'+pEsc(q[5]||'')+'</p><button onclick="nbDrop(\''+q.id+'\')">Đã nhớ, xóa khỏi sổ</button></div>').join('');
 };
 window.nbDrop=function(id){S.wr=(S.wr||[]).filter(x=>x!==id);save();notebookScr()};
 window.nbPractice=function(){
  const L=wrongList().map((v,i,a)=>{const j=i+Math.floor(Math.random()*(a.length-i));const x=a[j];a[j]=a[i];a[i]=x;return x}).slice(0,10);if(!L.length)return;
  T={pool:L,list:L.slice(),idx:0,right:0,wrong:0,timed:false,score:0,practice:true};nbNext();
 };
 function nbNext(){
  if(T.idx>=T.list.length){const r=T.right;save();app.innerHTML=H()+'<div class=c><h2>🔁 Luyện xong!</h2><p>Đúng '+r+'/'+T.list.length+'. Những câu đúng đã được gỡ khỏi sổ.</p><button class=b onclick=notebookScr()>📒 Về sổ tay</button><button onclick=home()>Menu</button></div>';return}
  const q=T.list[T.idx];T.q=q;T.lock=false;
  app.innerHTML=H()+'<div class=c><div class=row><b>Câu '+(T.idx+1)+'/'+T.list.length+'</b><small>'+pEsc(SJ[q[0]][0])+'</small></div>'+html(q,'nbAns')+'</div>';
  const f=document.querySelector('#taf');if(f&&f.focus)f.focus();
 }
 window.nbAns=function(v){
  if(!T||!T.practice||T.lock)return;T.lock=true;const q=T.q,good=right(q,v);note(q,good);good?T.right++:T.wrong++;
  document.querySelectorAll('.c .o,#taf,#taf+button').forEach(b=>b.disabled=true);
  document.querySelector('.c').insertAdjacentHTML('beforeend','<p class=fb><b>'+(good?'✔ Đúng! Đã gỡ khỏi sổ.':'✘ Đáp án: '+pEsc(ansText(q)))+'</b></p><p class=mu>'+pEsc(q[5]||'')+'</p><button class=b onclick=nbGo()>Tiếp tục</button>');
 };
 window.nbGo=function(){T.idx++;nbNext()};

 const homeCss=document.createElement('style');homeCss.textContent='.skill-tab-shortcut small,.daily-home-card small{color:rgba(255,255,255,.85)!important;opacity:1!important}';document.head.appendChild(homeCss);
 const hm=home;home=function(){hm();
  const grid=app.querySelector('.game-home-actions');
  if(!grid||grid.querySelector('[onclick="taScr()"]'))return;
  grid.querySelectorAll('button.b').forEach(x=>x.classList.remove('b')); /* chữ trắng trên nền sáng làm mất tên 'Phiêu lưu' */
  const n=(S.wr||[]).length,card=(fn,ico,t,sub)=>'<button onclick="'+fn+'"><span class="g-ico">'+ico+'</span><span><b>'+t+'</b><small>'+sub+'</small></span></button>';
  grid.insertAdjacentHTML('beforeend',
   card('taScr()','⏱️','Ôn nhanh 60 giây','Trả lời thật nhiều câu, lập kỷ lục')+
   card('notebookScr()','📒','Sổ tay lỗi sai','Ôn lại câu từng làm sai'+(n?' · '+n+' câu':''))+
   card('deepScr(0)','🌋','Vực sâu','36 màn khó sau mỗi Boss khu vực')+
   card('deepScr(1)','🌌','Đỉnh cao','Chặng khó nhất, thưởng gấp 2,5 lần'));
 };
})();

/* ===== 🎨 Chủ đề cảnh (rừng, núi, biển…) + hiệu ứng chuyển động ===== */
(function(){
 if(window.__fxScenes)return;window.__fxScenes=1;
 const KEY='dtnt-fx-v1',root=document.documentElement;
 const D={scene:'default',particles:'on',font:'100',trail:'off',panel:'clear'};
 let cfg={...D};try{cfg={...D,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}};
 const getImg=()=>{try{return localStorage.getItem(KEY+'-img')||''}catch(e){return''}};
 const motion=()=>root.dataset.motion||'full';
 const night=()=>root.dataset.theme==='dark';
 const uri=s=>"url('data:image/svg+xml,"+encodeURIComponent(s).replace(/'/g,'%27')+"')";
 const rng=seed=>{let x=seed>>>0||1;return()=>((x=(x*1664525+1013904223)>>>0)/4294967296)};
 const W=1200,svg=(H,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none">'+body+'</svg>';

 /* --- hình khối dùng chung (lặp liền mạch theo chiều ngang) --- */
 const peaks=(seed,c,base,amp)=>{const r=rng(seed),n=16,p=[[0,300-base]];for(let i=1;i<n;i++)p.push([i*W/n,300-base-(i%2?r()*amp:r()*amp*.35)]);p.push([W,300-base]);return svg(300,'<path d="M0,300 L'+p.map(a=>a[0].toFixed(0)+','+a[1].toFixed(0)).join(' L')+' L'+W+',300Z" fill="'+c+'"/>')};
 const hills=(seed,c,base,amp,k)=>{const r=rng(seed),ph=r()*6,ph2=r()*6;let d='M0,300';for(let x=0;x<=W;x+=20)d+=' L'+x+','+(300-base-amp*(.55+.3*Math.sin(2*Math.PI*k*x/W+ph)+.15*Math.sin(2*Math.PI*(k*2+1)*x/W+ph2))).toFixed(1);return svg(300,'<path d="'+d+' L'+W+',300Z" fill="'+c+'"/>')};
 const pines=(seed,c,base,n,hmin,hmax)=>{const r=rng(seed);let o='<rect x="0" y="'+(300-base)+'" width="'+W+'" height="'+base+'" fill="'+c+'"/>';for(let i=0;i<n;i++){const x=r()*W,h=hmin+r()*(hmax-hmin),w=h*.42;for(const dx of [0,-W,W]){const cx=x+dx;o+='<polygon points="'+cx+','+(300-base-h)+' '+(cx-w*.5)+','+(300-base-h*.5)+' '+(cx+w*.5)+','+(300-base-h*.5)+'" fill="'+c+'"/><polygon points="'+cx+','+(300-base-h*.72)+' '+(cx-w*.7)+','+(300-base-h*.12)+' '+(cx+w*.7)+','+(300-base-h*.12)+'" fill="'+c+'"/><rect x="'+(cx-3)+'" y="'+(300-base-h*.14)+'" width="6" height="'+(h*.16)+'" fill="'+c+'"/>'}}return svg(300,o)};
 const waves=(c,base,amp,k,ph)=>{let d='M0,300';for(let x=0;x<=W;x+=12)d+=' L'+x+','+(300-base-amp*Math.sin(2*Math.PI*k*x/W+ph)).toFixed(1);return svg(300,'<path d="'+d+' L'+W+',300Z" fill="'+c+'"/>')};
 const city=(seed,c,base,lit)=>{const r=rng(seed);let o='';let x=0;while(x<W){const w=34+r()*54,h=40+r()*(base);o+='<rect x="'+x.toFixed(0)+'" y="'+(300-h).toFixed(0)+'" width="'+w.toFixed(0)+'" height="'+h.toFixed(0)+'" fill="'+c+'"/>';if(lit)for(let wy=300-h+8;wy<292;wy+=13)for(let wx=x+6;wx<x+w-8;wx+=11)if(r()<.38)o+='<rect x="'+wx.toFixed(0)+'" y="'+wy.toFixed(0)+'" width="4" height="6" fill="'+(r()<.5?'#ffd77a':'#7fe4ff')+'" opacity=".85"/>';x+=w+r()*6}return svg(300,o)};
 const clouds=(seed,c,n)=>{const r=rng(seed);let o='';for(let i=0;i<n;i++){const x=r()*W,y=20+r()*120,s=.7+r()*.9;for(const dx of [0,-W,W]){const cx=x+dx;o+='<g fill="'+c+'"><ellipse cx="'+cx+'" cy="'+y+'" rx="'+60*s+'" ry="'+16*s+'"/><ellipse cx="'+(cx-34*s)+'" cy="'+(y+4*s)+'" rx="'+34*s+'" ry="'+12*s+'"/><ellipse cx="'+(cx+36*s)+'" cy="'+(y+5*s)+'" rx="'+38*s+'" ry="'+12*s+'"/></g>'}}return svg(300,o)};

 /* --- định nghĩa các cảnh: sky[ngày,đêm], layers [ảnh, chiều cao %, giây trôi], hạt [ngày,đêm] --- */
 const SC={
  default:{name:'Mặc định',ico:'🎴',prev:'linear-gradient(135deg,#dfe8f5,#f4f6fb)'},
  forest:{name:'Rừng cây',ico:'🌲',prev:'linear-gradient(#bfe8d4,#4f9a73)',
   sky:['linear-gradient(#a9dfcb,#e6f6dc 72%)','linear-gradient(#08201f,#1c4a45 80%)'],orb:['#fff4b8','#e8f3ff'],
   layers:n=>[[peaks(11,n?'#17413c':'#9fcab0',18,160),46,200],[pines(12,n?'#10342f':'#6fae88',20,26,60,120),38,120],[pines(13,n?'#0b2825':'#3f8566',16,22,90,170),32,70],[clouds(14,n?'#ffffff12':'#ffffffb0',5),70,260]],parts:['leaf','firefly']},
  mountain:{name:'Núi non',ico:'⛰️',prev:'linear-gradient(#cfe6ff,#8da4c9)',
   sky:['linear-gradient(#b8d8f8,#fdf1de 75%)','linear-gradient(#0b1230,#3a3d78 80%)'],orb:['#fff1b0','#f4f1ff'],
   layers:n=>[[clouds(21,n?'#ffffff10':'#ffffffc0',5),80,240],[peaks(22,n?'#2b3466':'#b6c6e3',40,190),56,260],[peaks(23,n?'#1f2754':'#8fa6cf',20,170),44,160],[peaks(24,n?'#141a3d':'#5e7aa8',8,130),34,90]],parts:['bird','star']},
  ocean:{name:'Đại dương',ico:'🌊',prev:'linear-gradient(#bfe9ff,#1f78a8)',
   sky:['linear-gradient(#bde9ff,#effcff 70%)','linear-gradient(#050d2b,#123a73 82%)'],orb:['#fff6c4','#f4f1ff'],
   layers:n=>[[clouds(31,n?'#ffffff10':'#ffffffc0',4),75,250],[waves(n?'#1a4f8f':'#7ccbe6',34,10,3,0),46,140],[waves(n?'#123c78':'#4aa8cf',26,12,4,1.3),38,100],[waves(n?'#0b2b5c':'#2384b3',16,14,5,2.4),30,64]],parts:['bubble','star']},
  desert:{name:'Sa mạc',ico:'🏜️',prev:'linear-gradient(#ffe2b8,#b9783a)',
   sky:['linear-gradient(#ffd7a1,#fff1d9 72%)','linear-gradient(#17102e,#4d2c52 80%)'],orb:['#fffbe0','#f6eeff'],
   layers:n=>[[hills(41,n?'#3a2650':'#ecc07d',40,60,2),50,220],[hills(42,n?'#2c1c40':'#dc9f5a',28,70,3),42,130],[hills(43,n?'#1f1330':'#bd7d3e',16,80,2),34,70]],parts:['dust','star']},
  snow:{name:'Tuyết trắng',ico:'❄️',prev:'linear-gradient(#dbe9f7,#9fc2e8)',
   sky:['linear-gradient(#cfe3f6,#f8fcff 72%)','linear-gradient(#0a1633,#2b4a7a 80%)'],orb:['#fffdf0','#e8f1ff'],
   layers:n=>[[peaks(51,n?'#3b5688':'#dbe8f8',34,170),52,240],[hills(52,n?'#2a4372':'#f3f8ff',30,70,2),38,140],[pines(53,n?'#1c3358':'#c4d9ef',14,20,60,120),32,90]],parts:['snow','snow']},
  space:{name:'Vũ trụ',ico:'🌌',prev:'linear-gradient(#0a0f2e,#5a2c9a)',
   sky:['radial-gradient(ellipse at 20% 20%,#5a2c9a66,transparent 55%),radial-gradient(ellipse at 80% 70%,#1d6fa866,transparent 55%),linear-gradient(#070b24,#1b1245)','radial-gradient(ellipse at 20% 20%,#5a2c9a88,transparent 55%),radial-gradient(ellipse at 80% 70%,#1d6fa888,transparent 55%),linear-gradient(#04061a,#150d3a)'],orb:['#c9b5ff','#c9b5ff'],
   layers:n=>[],parts:['star','star'],planet:1},
  sakura:{name:'Hoa anh đào',ico:'🌸',prev:'linear-gradient(#ffdbe8,#e48fb0)',
   sky:['linear-gradient(#ffd3e4,#fff6f9 72%)','linear-gradient(#1d1038,#4a2650 80%)'],orb:['#fffaf0','#fbeeff'],
   layers:n=>[[clouds(61,n?'#ffffff10':'#ffffffb8',4),75,260],[hills(62,n?'#3a2150':'#f6c3d4',40,70,2),48,180],[hills(63,n?'#2c183f':'#ea9bb8',24,80,3),38,110],[pines(64,n?'#1f1030':'#c76b93',12,14,70,130),30,70]],parts:['petal','petal']},
  city:{name:'Thành phố neon',ico:'🌃',prev:'linear-gradient(#0d1030,#7a3aa8)',
   sky:['linear-gradient(#ffb88a,#9a7bd0 70%,#3a2a78)','linear-gradient(#070a24,#2a1458 78%,#5c2a7a)'],orb:['#fff0c0','#e8f0ff'],
   layers:n=>[[city(71,n?'#161a45':'#5b4aa0',150,n),52,180],[city(72,n?'#0d1033':'#3b2f78',110,n),42,100],[city(73,n?'#070920':'#241b52',80,n),32,60]],parts:['rain','rain']},
  custom:{name:'Ảnh của tôi',ico:'🖼️',prev:'linear-gradient(135deg,#9aa6c8,#5b6385)'}
 };

 /* --- lớp cảnh + canvas hạt --- */
 let layer=null,cv=null,cx=null,raf=0,last=0,parts=[],ptype='';
 const CSS=document.createElement('style');CSS.id='fx-scene-css';
 CSS.textContent=`
 #scene-layer{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;contain:strict}
 #scene-layer .sc-sky,#scene-layer .sc-orb,#scene-layer .sc-l,#scene-layer canvas{position:absolute}
 #scene-layer .sc-sky{inset:0}
 #scene-layer .sc-orb{width:min(20vw,150px);aspect-ratio:1;right:12%;top:9%;border-radius:50%;filter:blur(1px);box-shadow:0 0 70px 30px var(--orb-glow,#fff6);background:var(--orb)}
 #scene-layer .sc-planet{position:absolute;width:min(34vw,300px);aspect-ratio:1;left:8%;bottom:-8%;border-radius:50%;background:radial-gradient(circle at 32% 30%,#ffd9a8,#c26a8a 45%,#3b1a5e 78%);box-shadow:inset -30px -20px 60px #0008,0 0 80px #b06ad66a}
 #scene-layer .sc-l{left:0;right:0;bottom:0;background-repeat:repeat-x;background-position:0 100%;background-size:1200px 100%}
 body:not(.ui-motion-off) #scene-layer .sc-l{animation:scDrift var(--t,120s) linear infinite}
 body.ui-motion-soft #scene-layer .sc-l{animation-duration:calc(var(--t,120s)*2)}
 body:not(.ui-motion-off) #scene-layer .sc-orb{animation:scOrb 9s ease-in-out infinite}
 @keyframes scDrift{to{background-position:-1200px 100%}}
 @keyframes scOrb{50%{transform:translateY(8px) scale(1.04)}}
 #scene-layer canvas{inset:0;width:100%;height:100%}
 #scene-layer.sc-custom{background-size:cover;background-position:center}
 body[data-scene]:not([data-scene=default]) :is(.c,.game-home-section){background:color-mix(in srgb,var(--pn) var(--pa,60%),transparent)}
 body[data-scene]:not([data-scene=default]) .top{background:none;border:0}
 body[data-scene]:not([data-scene=default]) .top>*{background:color-mix(in srgb,var(--pn) 78%,transparent);padding:4px 12px;border-radius:999px}
 body[data-scene]:not([data-scene=default]){background-image:none!important}
 .fx-sec{margin:14px 0;padding:12px 0 0;border-top:1px solid var(--ln,#ccd)}
 .fx-sec h3{margin:0 0 4px;font-size:16px}
 .fx-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin:10px 0}
 .fx-tile{display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 6px 9px;border:2px solid transparent;border-radius:14px;color:#fff;text-shadow:0 1px 4px #0009;cursor:pointer;transition:transform .18s,border-color .18s,box-shadow .18s}
 .fx-tile span{font-size:26px}.fx-tile b{font-size:12px}
 .fx-tile:hover{transform:translateY(-3px) scale(1.03)}
 .fx-tile.on{border-color:#fff;box-shadow:0 0 0 3px var(--ac,#1f7a6a),0 8px 20px #0004}
 #ui-settings-panel{max-height:92vh;overflow:auto}
 `;
 document.head.appendChild(CSS);

 const fit=()=>{if(!cv)return;cv.width=innerWidth;cv.height=innerHeight};
 const COL={leaf:['#7ec850','#c8d84a','#e8a23a','#58a05a'],petal:['#ffc2d6','#ffaac6','#fff0f5'],snow:['#ffffff'],bubble:['#ffffff'],dust:['#f3d29b','#e8bd7c'],rain:['#9fd8ff'],star:['#ffffff','#cfe3ff','#ffe9b0'],firefly:['#d8ff7a','#fff3a0'],bird:['#33455f']};
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 function mk(t,first){const w=cv.width,h=cv.height,p={t,x:Math.random()*w,y:first?Math.random()*h:-20,s:2+Math.random()*3,vx:0,vy:0,r:Math.random()*6,vr:(Math.random()-.5)*.06,ph:Math.random()*6,c:pick(COL[t]||['#fff']),a:1};
  if(t==='leaf'){p.s=5+Math.random()*5;p.vy=.6+Math.random()*.9;p.vx=.2+Math.random()*.5}
  else if(t==='petal'){p.s=4+Math.random()*4;p.vy=.5+Math.random()*.8;p.vx=.4+Math.random()*.6}
  else if(t==='snow'){p.s=1.5+Math.random()*3;p.vy=.5+Math.random()*1.1;p.vx=(Math.random()-.5)*.4}
  else if(t==='bubble'){p.s=3+Math.random()*7;p.y=first?Math.random()*h:h+10;p.vy=-(.4+Math.random()*.9);p.vx=0}
  else if(t==='dust'){p.s=1+Math.random()*2;p.y=Math.random()*h;p.x=first?Math.random()*w:-10;p.vx=1+Math.random()*2.2;p.vy=(Math.random()-.5)*.3;p.a=.5}
  else if(t==='rain'){p.s=10+Math.random()*14;p.vy=9+Math.random()*7;p.vx=-2.2;p.a=.45}
  else if(t==='star'){p.s=.6+Math.random()*1.6;p.y=Math.random()*h;p.vy=0}
  else if(t==='firefly'){p.s=2+Math.random()*2.4;p.y=Math.random()*h;p.vx=(Math.random()-.5)*.6;p.vy=(Math.random()-.5)*.6}
  else if(t==='bird'){p.s=7+Math.random()*6;p.y=40+Math.random()*h*.35;p.x=first?Math.random()*w:-30;p.vx=.5+Math.random()*.9;p.vy=0}
  return p}
 function stop(){cancelAnimationFrame(raf);raf=0}
 function draw(t){
  raf=requestAnimationFrame(draw);if(document.hidden||t-last<33)return;last=t;
  const w=cv.width,h=cv.height;cx.clearRect(0,0,w,h);
  for(let i=0;i<parts.length;i++){const p=parts[i];
   switch(p.t){
    case'leaf':case'petal':p.ph+=.03;p.x+=p.vx+Math.sin(p.ph)*.8;p.y+=p.vy;p.r+=p.vr*2;cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.globalAlpha=.9;cx.beginPath();cx.ellipse(0,0,p.s,p.s*(p.t==='leaf'?.45:.6),0,0,6.3);cx.fill();cx.restore();if(p.y>h+20||p.x>w+20)parts[i]=mk(p.t,false);break;
    case'snow':p.ph+=.02;p.x+=p.vx+Math.sin(p.ph)*.35;p.y+=p.vy;cx.globalAlpha=.85;cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.s,0,6.3);cx.fill();if(p.y>h+10)parts[i]=mk('snow',false);break;
    case'bubble':p.ph+=.04;p.x+=Math.sin(p.ph)*.5;p.y+=p.vy;cx.globalAlpha=.55;cx.strokeStyle='#fff';cx.lineWidth=1.2;cx.beginPath();cx.arc(p.x,p.y,p.s,0,6.3);cx.stroke();cx.fillStyle='#fff6';cx.beginPath();cx.arc(p.x-p.s*.3,p.y-p.s*.3,p.s*.25,0,6.3);cx.fill();if(p.y<-12)parts[i]=mk('bubble',false);break;
    case'dust':p.x+=p.vx;p.y+=p.vy;cx.globalAlpha=p.a;cx.fillStyle=p.c;cx.fillRect(p.x,p.y,p.s,p.s);if(p.x>w+10)parts[i]=mk('dust',false);break;
    case'rain':p.x+=p.vx;p.y+=p.vy;cx.globalAlpha=p.a;cx.strokeStyle=p.c;cx.lineWidth=1;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x+p.vx*1.4,p.y-p.s);cx.stroke();if(p.y>h+20){parts[i]=mk('rain',false);parts[i].y=-10}break;
    case'star':p.ph+=.04;cx.globalAlpha=.45+.45*Math.sin(p.ph);cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.s,0,6.3);cx.fill();break;
    case'firefly':p.ph+=.05;p.x+=p.vx+Math.sin(p.ph*.7)*.3;p.y+=p.vy+Math.cos(p.ph*.6)*.3;if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1;{const g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.s*5);g.addColorStop(0,p.c);g.addColorStop(1,'transparent');cx.globalAlpha=.35+.5*Math.sin(p.ph);cx.fillStyle=g;cx.beginPath();cx.arc(p.x,p.y,p.s*5,0,6.3);cx.fill()}break;
    case'bird':p.ph+=.14;p.x+=p.vx;{const f=Math.sin(p.ph)*p.s*.5;cx.globalAlpha=.7;cx.strokeStyle=p.c;cx.lineWidth=1.6;cx.beginPath();cx.moveTo(p.x-p.s,p.y+f);cx.quadraticCurveTo(p.x-p.s*.4,p.y-p.s*.4,p.x,p.y);cx.quadraticCurveTo(p.x+p.s*.4,p.y-p.s*.4,p.x+p.s,p.y+f);cx.stroke()}if(p.x>w+30)parts[i]=mk('bird',false);break;
   }}
  /* sao băng thỉnh thoảng cho cảnh có sao */
  if(ptype==='star'){
   if(!draw.sh&&Math.random()<.004)draw.sh={x:Math.random()*w*.8+w*.2,y:Math.random()*h*.3,l:0};
   if(draw.sh){const s=draw.sh;s.x-=14;s.y+=7;s.l++;cx.globalAlpha=Math.max(0,1-s.l/22);cx.strokeStyle='#fff';cx.lineWidth=2;cx.beginPath();cx.moveTo(s.x,s.y);cx.lineTo(s.x+60,s.y-30);cx.stroke();if(s.l>22)draw.sh=null}
  }
  cx.globalAlpha=1;
 }
 function startParts(type){
  stop();parts=[];ptype=type||'';
  if(!cv||!type||cfg.particles==='off'||motion()==='off')return;
  const area=innerWidth*innerHeight,base=Math.min(type==='star'?150:100,Math.round(area/(type==='rain'?9000:type==='star'?9000:16000)));
  const n=Math.max(8,Math.round(base*(motion()==='soft'?.45:1)*(type==='firefly'?.35:1)));
  for(let i=0;i<n;i++)parts.push(mk(type,true));
  raf=requestAnimationFrame(draw);
 }
 const ACC={forest:['#1f7a52','#4fd194'],mountain:['#35609e','#7fb0f0'],ocean:['#0b6f9c','#5cc8f0'],desert:['#b4571f','#f0a060'],snow:['#3a6ea5','#8cc0f5'],space:['#6d4bd8','#a58bff'],sakura:['#c0457a','#ff9cc4'],city:['#8a3fd0','#ff6ad5'],custom:['#1f7a6a','#46c2a8']};
 const ink=c=>{const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4));return .2126*v[0]+.7152*v[1]+.0722*v[2]>.42?'#10162e':'#ffffff'};
 const PA={solid:'94%',mid:'74%',clear:'54%'};
 function adapt(){
  const id=cfg.scene,n=night(),a=ACC[id];
  if(id==='default'||!a){root.style.removeProperty('--ac');root.style.removeProperty('--ac-ink')}
  else{const c=a[n?1:0];root.style.setProperty('--ac',c);root.style.setProperty('--ac-ink',ink(c))}
  let pa=PA[cfg.panel]||PA.clear;if(id==='custom'&&cfg.panel==='clear')pa='76%';
  root.style.setProperty('--pa',pa);
 }
 function render(){
  const id=cfg.scene,s=SC[id],n=night();
  adapt();
  document.body.dataset.scene=id;
  if(layer){layer.remove();layer=null;cv=null}stop();
  if(!s||id==='default')return;
  layer=document.createElement('div');layer.id='scene-layer';
  if(id==='custom'){
   const im=getImg();if(!im){cfg.scene='default';save();return render()}
   layer.className='sc-custom';layer.style.backgroundImage='url("'+im+'")';
  }else{
   layer.innerHTML='<div class=sc-sky style="background:'+s.sky[n?1:0]+'"></div><div class=sc-orb style="--orb:'+s.orb[n?1:0]+';--orb-glow:'+(n?'#cfd8ff55':'#fff3b088')+'"></div>'+(s.planet?'<div class=sc-planet></div>':'')+
    s.layers(n).map(l=>'<div class=sc-l style="height:'+l[1]+'%;background-image:'+uri(l[0])+';--t:'+l[2]+'s"></div>').join('')+'<canvas></canvas>';
   cv=layer.querySelector('canvas');cx=cv.getContext('2d');
  }
  document.body.prepend(layer);
  if(cv){fit();startParts(s.parts?s.parts[n?1:0]:'')}
 }
 addEventListener('resize',()=>{if(cv){fit();if(ptype)startParts(ptype)}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cv&&ptype&&!raf&&parts.length)raf=requestAnimationFrame(draw)});
 new MutationObserver(()=>{render()}).observe(root,{attributes:true,attributeFilter:['data-theme','data-motion']});

 /* --- cỡ chữ + vệt sáng chuột --- */
 function applyFont(){const a=document.getElementById('app');if(a)a.style.zoom=cfg.font==='100'?'':(+cfg.font/100)}
 const trail=[];let tcv=null,tcx=null,traf=0;
 function trailLoop(){
  traf=requestAnimationFrame(trailLoop);tcx.clearRect(0,0,tcv.width,tcv.height);
  for(let i=trail.length-1;i>=0;i--){const p=trail[i];p.l--;p.x+=p.vx;p.y+=p.vy;p.vy+=.05;tcx.globalAlpha=Math.max(0,p.l/28);tcx.fillStyle=p.c;tcx.beginPath();tcx.arc(p.x,p.y,p.s*(p.l/28)+.4,0,6.3);tcx.fill();if(p.l<=0)trail.splice(i,1)}
  if(!trail.length){cancelAnimationFrame(traf);traf=0}
 }
 function onMove(e){
  if(cfg.trail!=='on'||motion()==='off'||e.pointerType==='touch')return;
  if(!tcv){tcv=document.createElement('canvas');tcv.style.cssText='position:fixed;inset:0;z-index:9998;pointer-events:none';document.body.appendChild(tcv);tcx=tcv.getContext('2d')}
  tcv.width=innerWidth;tcv.height=innerHeight;
  for(let i=0;i<2;i++)trail.push({x:e.clientX,y:e.clientY,vx:(Math.random()-.5)*1.6,vy:(Math.random()-.5)*1.6,s:2+Math.random()*3,l:28,c:['#ffe27a','#9be7ff','#ffb3d9','#c4ffb0'][Math.floor(Math.random()*4)]});
  if(trail.length>90)trail.splice(0,trail.length-90);
  if(!traf)traf=requestAnimationFrame(trailLoop);
 }
 addEventListener('pointermove',onMove,{passive:true});

 /* --- bảng cài đặt: thêm mục "Chủ đề cảnh & hiệu ứng" vào panel sẵn có --- */
 function resizeToDataUrl(file){return new Promise((ok,bad)=>{const fr=new FileReader();fr.onerror=()=>bad(new Error('read'));fr.onload=()=>{const im=new Image();im.onerror=()=>bad(new Error('img'));im.onload=()=>{const m=1600,k=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.72))};im.src=fr.result};fr.readAsDataURL(file)})}
 function inject(shade){
  const panel=shade.querySelector('#ui-settings-panel'),act=panel&&panel.querySelector('.ui-actions');if(!panel||!act||panel.querySelector('.fx-sec'))return;
  const sec=document.createElement('div');sec.className='fx-sec';
  const opt=(k,arr)=>arr.map(a=>'<option value="'+a[0]+'"'+(cfg[k]===a[0]?' selected':'')+'>'+a[1]+'</option>').join('');
  sec.innerHTML='<h3>🎨 Chủ đề cảnh &amp; hiệu ứng</h3><p class="ui-sub">Chọn khung cảnh cho thế giới của bạn. Cảnh đổi theo chế độ Sáng/Tối, hiệu ứng theo mức chuyển động ở trên.</p><div class="fx-tiles">'+
   Object.keys(SC).map(id=>'<button type=button class="fx-tile'+(cfg.scene===id?' on':'')+'" data-scene="'+id+'" style="background:'+SC[id].prev+'"><span>'+SC[id].ico+'</span><b>'+SC[id].name+'</b></button>').join('')+'</div>'+
   '<div class="ui-setting fx-up" style="'+(cfg.scene==='custom'?'':'display:none')+'"><div><b>Ảnh nền của bạn</b><small>Ảnh được thu nhỏ và lưu trên thiết bị này</small></div><span><input type=file accept="image/*" id=fx-file style="max-width:150px"> <button type=button id=fx-clear>Xóa</button></span></div>'+
   '<div class="ui-setting"><div><b>Hạt chuyển động</b><small>Lá rơi, tuyết, đom đóm, sao băng…</small></div><select data-fx="particles">'+opt('particles',[['on','Bật'],['off','Tắt']])+'</select></div>'+
   '<div class="ui-setting"><div><b>Cỡ chữ &amp; giao diện</b><small>Phóng to hoặc thu nhỏ nội dung</small></div><select data-fx="font">'+opt('font',[['90','Nhỏ'],['100','Vừa'],['112','Lớn'],['125','Rất lớn']])+'</select></div>'+
   '<div class="ui-setting"><div><b>Vệt sáng theo chuột</b><small>Chỉ hiện trên máy tính</small></div><select data-fx="trail">'+opt('trail',[['off','Tắt'],['on','Bật']])+'</select></div>';
  panel.insertBefore(sec,act);
  const upRow=sec.querySelector('.fx-up');
  sec.querySelectorAll('.fx-tile').forEach(t=>t.onclick=()=>{
   const id=t.dataset.scene;cfg.scene=id;
   if(id==='custom'&&!getImg()){upRow.style.display='';sec.querySelectorAll('.fx-tile').forEach(x=>x.classList.toggle('on',x===t));sec.querySelector('#fx-file').click();return}
   save();render();sec.querySelectorAll('.fx-tile').forEach(x=>x.classList.toggle('on',x===t));upRow.style.display=id==='custom'?'':'none';
  });
  sec.querySelector('#fx-file').onchange=async e=>{
   const f=e.target.files&&e.target.files[0];if(!f)return;
   try{const d=await resizeToDataUrl(f);localStorage.setItem(KEY+'-img',d);cfg.scene='custom';save();render();sec.querySelectorAll('.fx-tile').forEach(x=>x.classList.toggle('on',x.dataset.scene==='custom'))}
   catch(err){alert('Không dùng được ảnh này. Hãy thử ảnh khác hoặc nhỏ hơn.');cfg.scene=cfg.scene==='custom'&&!getImg()?'default':cfg.scene;save();render()}
  };
  sec.querySelector('#fx-clear').onclick=()=>{try{localStorage.removeItem(KEY+'-img')}catch(e){}if(cfg.scene==='custom'){cfg.scene='default';save();render();sec.querySelectorAll('.fx-tile').forEach(x=>x.classList.toggle('on',x.dataset.scene==='default'))}};
  sec.querySelectorAll('[data-fx]').forEach(el=>el.onchange=()=>{cfg[el.dataset.fx]=el.value;save();applyFont();render()});
 }
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.id==='ui-settings-shade')inject(n)}).observe(document.body,{childList:true});

 /* ===== Hiệu ứng toàn game ===== */
 const FX=document.createElement('style');FX.id='fx-global-css';
 FX.textContent=`
 body:not(.ui-motion-off) .fx-in{animation:fxIn .6s cubic-bezier(.2,.85,.25,1) both;animation-delay:calc(var(--i,0)*55ms)}
 @keyframes fxIn{from{opacity:0;transform:translateY(22px) scale(.96);filter:blur(5px)}60%{filter:blur(0)}to{opacity:1;transform:none;filter:none}}
 body:not(.ui-motion-off) .fx-shake{animation:fxShake .5s cubic-bezier(.36,.07,.19,.97)}
 @keyframes fxShake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-7px)}40%,60%{transform:translateX(7px)}}
 #fx-flash{position:fixed;inset:0;z-index:9997;pointer-events:none;background:radial-gradient(circle,transparent 45%,rgba(230,50,50,.55));animation:fxFlash .8s ease-out forwards}
 @keyframes fxFlash{from{opacity:1}to{opacity:0}}
 .fx-rip{position:absolute;border-radius:50%;pointer-events:none;background:radial-gradient(circle,#ffffffaa,#ffffff00 70%);transform:scale(0);animation:fxRip .6s ease-out forwards}
 @keyframes fxRip{to{transform:scale(1);opacity:0}}
 body:not(.ui-motion-off) button:not(#world-menu-toggle):not(.fx-tile),body:not(.ui-motion-off) .o{position:relative;overflow:hidden}
 body:not(.ui-motion-off) .b::before{content:"";position:absolute;top:0;left:-130%;width:55%;height:100%;background:linear-gradient(100deg,transparent,#ffffff59,transparent);transform:skewX(-20deg);pointer-events:none}
 body:not(.ui-motion-off) .b:hover::before{animation:fxShine .75s ease}
 @keyframes fxShine{to{left:190%}}
 body:not(.ui-motion-off) .game-home-actions button,body:not(.ui-motion-off) .o{transition:transform .22s cubic-bezier(.2,.8,.2,1),box-shadow .22s,background .22s}
 body:not(.ui-motion-off) .game-home-actions button:hover{transform:translateY(-4px) rotate(-.35deg);box-shadow:0 12px 26px #1b21402e}
 body:not(.ui-motion-off) .game-home-actions button:active{transform:translateY(0) scale(.98)}
 body:not(.ui-motion-off) .game-home-actions button:hover .g-ico{animation:fxBob .6s ease}
 @keyframes fxBob{30%{transform:translateY(-6px) scale(1.12) rotate(-6deg)}60%{transform:translateY(0) scale(.97)}}
 body:not(.ui-motion-off) .o:hover:not(:disabled){transform:translateX(6px)}
 body:not(.ui-motion-off) .o:active:not(:disabled){transform:scale(.98)}
 body:not(.ui-motion-off) .top b{background:linear-gradient(90deg,currentColor 40%,#f0b840,currentColor 60%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:fxTitle 6s linear infinite}
 @keyframes fxTitle{to{background-position:-250% 0}}
 .fx-pop{animation:fxPop .5s cubic-bezier(.3,1.6,.5,1)}
 @keyframes fxPop{from{transform:scale(.6);opacity:0}}
 `;
 document.head.appendChild(FX);

 /* gợn sóng khi bấm */
 addEventListener('pointerdown',e=>{
  if(motion()==='off')return;const b=e.target.closest&&e.target.closest('button,.o');
  if(!b||b.disabled||b.id==='world-menu-toggle'||b.classList.contains('fx-tile'))return;
  const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2,s=document.createElement('span');s.className='fx-rip';
  s.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
  b.appendChild(s);setTimeout(()=>s.remove(),650);
 },{passive:true});

 /* pháo giấy khi thắng, rung màn hình + viền đỏ khi thua, số điểm chạy lên */
 function confetti(){
  if(motion()==='off')return;
  const c=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;z-index:9999;pointer-events:none';c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);
  const g=c.getContext('2d'),N=motion()==='soft'?70:150,cols=['#ffd23f','#ff6b6b','#4ecdc4','#7b6cff','#ff9ff3','#6bff95'];
  const ps=Array.from({length:N},(_,i)=>({x:innerWidth*(.2+.6*Math.random()),y:innerHeight*.35,vx:(Math.random()-.5)*14,vy:-6-Math.random()*11,w:6+Math.random()*7,h:3+Math.random()*5,r:Math.random()*6,vr:(Math.random()-.5)*.4,c:cols[i%cols.length]}));
  let f=0;(function tick(){f++;g.clearRect(0,0,c.width,c.height);for(const p of ps){p.vy+=.32;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.globalAlpha=Math.max(0,1-f/170);g.fillStyle=p.c;g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore()}if(f<170)requestAnimationFrame(tick);else c.remove()})();
 }
 function countUp(el){
  const v=parseInt(el.textContent.replace(/\D/g,''),10);if(!(v>0)||v>999999||!/^\s*\d[\d.,]*\s*$/.test(el.textContent))return;
  const t0=performance.now(),txt=el.textContent;
  (function st(t){const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);el.textContent=k<1?Math.round(v*e):txt;if(k<1)requestAnimationFrame(st)})(t0);
 }
 const app=document.getElementById('app');let lastKey='',lastFx=0;
 if(app)new MutationObserver(()=>{
  if(motion()==='off')return;
  const h=app.querySelector('h1,h2'),ht=h?h.textContent.trim():'',key=(app.firstElementChild?app.firstElementChild.className:'')+'|'+ht.slice(0,60);
  if(key===lastKey)return;lastKey=key;
  /* xuất hiện lần lượt */
  [...app.children].slice(0,12).forEach((el,i)=>{if(el.classList.contains('top'))return;el.style.setProperty('--i',i);el.classList.add('fx-in')});
  app.querySelectorAll('.game-home-actions>*,.st-grid>*,.rw>*').forEach((el,i)=>{if(i>11)return;el.style.setProperty('--i',i+2);el.classList.add('fx-in')});
  /* kết quả trận */
  if(Date.now()-lastFx<2500)return;
  if(/Chiến thắng|Bạn thắng|Hoàn thành|Kỷ lục|chinh phục|Luyện xong|Hết giờ|🏆/.test(ht)){
   lastFx=Date.now();setTimeout(confetti,250);
   app.querySelectorAll('.c p b').forEach((b,i)=>{if(i<4)countUp(b)});
  }else if(/gục ngã|Thất bại|Kết thúc trận|Thua trận|💀|💔/.test(ht)){
   lastFx=Date.now();app.classList.remove('fx-shake');void app.offsetWidth;app.classList.add('fx-shake');
   const f=document.createElement('div');f.id='fx-flash';document.body.appendChild(f);setTimeout(()=>f.remove(),900);
  }
 }).observe(app,{childList:true});

 window.__fx={cfg,SC,save,render,applyFont,getImg,resizeToDataUrl,KEY,D};
 applyFont();render();
})();

/* ===== Gói câu hỏi bổ sung (Hóa, Sinh, Sử, Văn, Tin, Kiến thức chung, Tiếng Anh) ===== */
(function(){
 const N=[
  /* ---- Hóa học ---- */
  [2,1,"Hạt mang điện dương trong nguyên tử là:",["electron","proton","neutron","photon"],1,"Proton mang điện tích dương, electron mang điện âm, neutron không mang điện."],
  [2,1,"Số hiệu nguyên tử Z của một nguyên tố bằng:",["số neutron","số proton","số khối","số lớp electron"],1,"Z = số proton = số electron (trong nguyên tử trung hòa)."],
  [2,2,"Cấu hình electron của nguyên tử Na (Z = 11) là:",["1s²2s²2p⁶3s¹","1s²2s²2p⁵3s²","1s²2s²2p⁶3s²","1s²2s²2p⁴3s³"],0,"11 electron: 2 + 8 + 1 → 1s²2s²2p⁶3s¹."],
  [2,2,"Trong một chu kì, theo chiều tăng của điện tích hạt nhân, độ âm điện nói chung:",["giảm dần","tăng dần","không đổi","giảm rồi tăng"],1,"Độ âm điện tăng dần từ trái sang phải trong chu kì."],
  [2,1,"Liên kết trong phân tử NaCl là liên kết:",["ion","cộng hóa trị không phân cực","cộng hóa trị phân cực","kim loại"],0,"Na nhường electron cho Cl tạo ion Na⁺ và Cl⁻, liên kết bằng lực hút tĩnh điện."],
  [2,2,"Liên kết trong phân tử H₂O là liên kết:",["ion","cộng hóa trị phân cực","cộng hóa trị không phân cực","hydrogen giữa các nguyên tử"],1,"O có độ âm điện lớn hơn H nên cặp electron chung lệch về O."],
  [2,2,"Số oxi hóa của lưu huỳnh trong H₂SO₄ là:",["+2","+4","+6","−2"],2,"2(+1) + x + 4(−2) = 0 → x = +6."],
  [2,1,"Trong phản ứng oxi hóa – khử, chất khử là chất:",["nhận electron","nhường electron","không thay đổi số oxi hóa","luôn là kim loại"],1,"Chất khử nhường electron, số oxi hóa tăng."],
  [2,1,"Các nguyên tố nhóm VIIA được gọi là:",["kim loại kiềm","halogen","khí hiếm","kim loại kiềm thổ"],1,"Nhóm VIIA gồm F, Cl, Br, I… gọi là halogen."],
  [2,2,"Khí clo tác dụng với dung dịch NaOH ở nhiệt độ thường tạo ra nước:",["Javel (Gia-ven)","vôi trong","cường toan","oxi già"],0,"Cl₂ + 2NaOH → NaCl + NaClO + H₂O; hỗn hợp NaCl, NaClO là nước Javel."],
  [2,2,"Phản ứng tỏa nhiệt có biến thiên enthalpy ΔH:",["ΔH < 0","ΔH > 0","ΔH = 0","không xác định"],0,"Phản ứng tỏa nhiệt giải phóng năng lượng ra môi trường nên ΔH < 0."],
  [2,2,"Yếu tố nào sau đây KHÔNG làm tăng tốc độ phản ứng?",["Tăng nhiệt độ","Tăng nồng độ chất phản ứng","Dùng chất xúc tác","Giảm nhiệt độ"],3,"Giảm nhiệt độ làm giảm tốc độ phản ứng."],
  [2,1,"Lớp electron thứ hai (lớp L) chứa tối đa bao nhiêu electron?",["2","8","18","32"],1,"Lớp thứ n chứa tối đa 2n² electron: 2·2² = 8."],
  [2,1,"Các đồng vị của cùng một nguyên tố có cùng số proton nhưng khác nhau về số:",["electron","neutron","lớp electron","điện tích hạt nhân"],1,"Đồng vị khác nhau số neutron nên khác số khối."],
  [2,2,"Phân tử nào sau đây có liên kết cộng hóa trị không phân cực?",["HCl","H₂O","Cl₂","NaCl"],2,"Cl₂ gồm hai nguyên tử giống nhau nên cặp electron chung không bị lệch."],
  [2,1,"Điện tích hạt nhân của nguyên tử sắt (Z = 26) là:",["+26","−26","+56","+30"],0,"Điện tích hạt nhân bằng +Z."],
  [2,2,"Khối lượng mol nguyên tử của clo (làm tròn đến một chữ số thập phân) là bao nhiêu g/mol?",null,["35,5","35.5"],"Nguyên tử khối trung bình của Cl là 35,5."],
  [2,2,"Nguyên tố có Z = 17 thuộc nhóm nào?",["IA","VA","VIIA","VIIIA"],2,"Cấu hình 1s²2s²2p⁶3s²3p⁵, có 7 electron lớp ngoài cùng → nhóm VIIA."],
  [2,3,"Trong dãy HF, HCl, HBr, HI, axit có tính axit mạnh nhất là:",["HF","HCl","HBr","HI"],3,"Tính axit tăng từ HF đến HI."],
  [2,1,"Công thức hóa học của muối ăn là gì?",null,["NaCl"],"Muối ăn là natri clorua."],
  [2,2,"Số mol của 5,6 gam sắt (M = 56 g/mol) là bao nhiêu?",null,["0,1","0.1"],"n = m/M = 5,6/56 = 0,1 mol."],
  [2,3,"Ở điều kiện chuẩn (25 °C, 1 bar), 1 mol khí bất kì chiếm thể tích bao nhiêu lít? (làm tròn 2 chữ số thập phân)",null,["24,79","24.79"],"Thể tích mol khí ở điều kiện chuẩn là 24,79 L/mol."],
  [2,2,"Trong phản ứng Fe + CuSO₄ → FeSO₄ + Cu, chất oxi hóa là:",["Fe","CuSO₄ (ion Cu²⁺)","FeSO₄","Cu"],1,"Cu²⁺ nhận electron từ Fe để thành Cu nên là chất oxi hóa."],
  [2,2,"Nguyên tố có cấu hình electron 1s²2s²2p⁶3s²3p⁵ là:",["kim loại","phi kim","khí hiếm","á kim"],1,"Có 7 electron lớp ngoài cùng nên dễ nhận thêm 1 electron: phi kim."],
  [2,1,"Quy tắc octet cho rằng nguyên tử có xu hướng đạt cấu hình bền vững với bao nhiêu electron ở lớp ngoài cùng?",["2","4","8","18"],2,"Cấu hình 8 electron ở lớp ngoài cùng giống khí hiếm."],
  [2,2,"Phân tử nào sau đây có liên kết ba giữa hai nguyên tử?",["O₂","N₂","H₂","Cl₂"],1,"Phân tử N₂ có N≡N (liên kết ba)."],

  /* ---- Sinh học ---- */
  [3,1,"Đơn vị cấu trúc và chức năng cơ bản của mọi sinh vật là:",["mô","cơ quan","tế bào","phân tử"],2,"Mọi sinh vật đều được cấu tạo từ tế bào."],
  [3,1,"Bào quan thực hiện quang hợp ở tế bào thực vật là:",["ti thể","lục lạp","ribosome","không bào"],1,"Lục lạp chứa diệp lục để hấp thụ ánh sáng."],
  [3,1,"“Nhà máy năng lượng” của tế bào là:",["ti thể","lysosome","lưới nội chất","bộ máy Golgi"],0,"Ti thể thực hiện hô hấp tế bào, tạo ATP."],
  [3,2,"Thành phần chính của màng sinh chất là:",["tinh bột và cellulose","phospholipid và protein","DNA và RNA","đường đôi và nước"],1,"Màng sinh chất có lớp kép phospholipid cùng protein."],
  [3,1,"Đơn phân cấu tạo nên protein là:",["nucleotide","amino acid","glucose","acid béo"],1,"Protein là chuỗi các amino acid."],
  [3,1,"Đơn phân cấu tạo nên DNA là:",["amino acid","nucleotide","monosaccharide","glycerol"],1,"DNA gồm các nucleotide A, T, G, C."],
  [3,1,"Chất xúc tác sinh học trong tế bào là:",["hormone","enzyme","vitamin","kháng thể"],1,"Enzyme làm tăng tốc độ phản ứng và không bị biến đổi sau phản ứng."],
  [3,1,"Quá trình phân bào giúp cơ thể đa bào lớn lên và thay thế tế bào già là:",["giảm phân","nguyên phân","thụ tinh","trao đổi chất"],1,"Nguyên phân tạo hai tế bào con giống hệt tế bào mẹ."],
  [3,1,"Bộ nhiễm sắc thể lưỡng bội của người là 2n = 46. Giao tử của người có bao nhiêu nhiễm sắc thể?",null,["23"],"Giao tử mang bộ đơn bội n = 23."],
  [3,2,"Phân tử năng lượng chính được tạo ra trong hô hấp tế bào là:",["ATP","DNA","RNA","ADN polymerase"],0,"ATP là “đồng tiền năng lượng” của tế bào."],
  [3,3,"Pha sáng của quang hợp tạo ra những sản phẩm nào cung cấp cho pha tối?",["ATP và NADPH","CO₂ và H₂O","glucose và O₂","tinh bột và nước"],0,"Pha sáng tạo ATP, NADPH (và giải phóng O₂)."],
  [3,3,"Pha tối của quang hợp diễn ra ở:",["màng tilacoit","chất nền (stroma) của lục lạp","ti thể","nhân tế bào"],1,"Chu trình Calvin diễn ra trong stroma."],
  [3,2,"Vận chuyển chất từ nơi có nồng độ thấp đến nơi có nồng độ cao, cần tiêu tốn năng lượng, gọi là:",["khuếch tán","thẩm thấu","vận chuyển chủ động","vận chuyển thụ động"],2,"Vận chuyển chủ động ngược chiều gradien nồng độ, cần ATP."],
  [3,1,"Sự di chuyển của nước qua màng bán thấm từ nơi có nồng độ chất tan thấp đến nơi có nồng độ chất tan cao gọi là:",["thẩm thấu","khuếch tán","ẩm bào","thực bào"],0,"Đó là hiện tượng thẩm thấu."],
  [3,2,"Điểm khác biệt cơ bản của tế bào nhân sơ so với tế bào nhân thực là:",["không có màng sinh chất","chưa có nhân hoàn chỉnh (không có màng nhân)","không có ribosome","không có DNA"],1,"Tế bào nhân sơ chưa có màng nhân bao bọc vật chất di truyền."],
  [3,1,"Các sinh vật tự dưỡng quang hợp như cây xanh thuộc giới:",["Nấm","Động vật","Thực vật","Khởi sinh"],2,"Giới Thực vật gồm các sinh vật nhân thực, đa bào, tự dưỡng quang hợp."],
  [3,2,"Ở kì giữa của nguyên phân, các nhiễm sắc thể:",["phân li về hai cực","xếp thành một hàng ở mặt phẳng xích đạo","bắt đầu tháo xoắn","nhân đôi"],1,"Kì giữa: nhiễm sắc thể đóng xoắn cực đại và xếp một hàng ở giữa tế bào."],
  [3,2,"Công thức phân tử của glucose là gì?",null,["C6H12O6","c6h12o6"],"Glucose là đường đơn có công thức C₆H₁₂O₆."],
  [3,1,"Bào quan nào tổng hợp protein?",["ribosome","lysosome","ti thể","lục lạp"],0,"Ribosome là nơi diễn ra tổng hợp protein."],
  [3,2,"Sữa chua được làm ra nhờ quá trình lên men do:",["nấm men","vi khuẩn lactic","virus","tảo lục"],1,"Vi khuẩn lactic chuyển đường lactose thành acid lactic."],
  [3,2,"Cấu tạo cơ bản của virus gồm:",["tế bào chất và nhân","vỏ protein và lõi acid nucleic","màng sinh chất và ribosome","thành tế bào và nhân"],1,"Virus chưa có cấu tạo tế bào: vỏ capsid và lõi DNA hoặc RNA."],
  [3,1,"Bên ngoài màng sinh chất của tế bào thực vật có:",["thành tế bào bằng cellulose","vỏ nhầy","lông roi","chất nền ngoại bào"],0,"Thành tế bào thực vật cấu tạo chủ yếu bằng cellulose."],
  [3,2,"Nguyên phân từ một tế bào mẹ tạo ra hai tế bào con có bộ nhiễm sắc thể:",["giảm một nửa","giống tế bào mẹ","gấp đôi tế bào mẹ","hoàn toàn khác nhau"],1,"Nguyên phân giữ nguyên bộ nhiễm sắc thể 2n."],
  [3,2,"Giảm phân tạo ra các tế bào con (giao tử) có bộ nhiễm sắc thể:",["2n","n","4n","3n"],1,"Giảm phân làm số nhiễm sắc thể giảm đi một nửa."],
  [3,3,"Diệp lục hấp thụ mạnh nhất ánh sáng có màu:",["xanh lục","đỏ và xanh tím","vàng","da cam"],1,"Diệp lục hấp thụ nhiều ở vùng ánh sáng đỏ và xanh tím, phản xạ ánh sáng xanh lục."],

  /* ---- Lịch sử ---- */
  [4,1,"Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng vào năm nào?",null,["938"],"Chiến thắng Bạch Đằng năm 938 mở ra thời kì độc lập lâu dài."],
  [4,1,"Nhà nước Văn Lang do các vua nào đứng đầu?",["An Dương Vương","Hùng Vương","Triệu Đà","Lý Nam Đế"],1,"Văn Lang là nhà nước đầu tiên của người Việt, đứng đầu là Hùng Vương, đóng đô ở Phong Châu."],
  [4,1,"Cuộc khởi nghĩa của Hai Bà Trưng nổ ra vào năm nào?",null,["40"],"Mùa xuân năm 40, Hai Bà Trưng phất cờ khởi nghĩa chống quân Đông Hán."],
  [4,1,"Ai là người lãnh đạo khởi nghĩa Lam Sơn?",["Lê Lợi","Trần Hưng Đạo","Quang Trung","Lý Thường Kiệt"],0,"Lê Lợi cùng Nguyễn Trãi lãnh đạo khởi nghĩa Lam Sơn (1418–1427)."],
  [4,2,"Năm 1010, Lý Công Uẩn quyết định dời đô từ Hoa Lư về:",["Phú Xuân","Thăng Long","Phong Châu","Cổ Loa"],1,"Chiếu dời đô đưa kinh đô về Đại La, sau đổi tên Thăng Long."],
  [4,1,"Ba lần kháng chiến chống quân Mông – Nguyên diễn ra dưới triều đại nào?",["Lý","Trần","Lê sơ","Nguyễn"],1,"Nhà Trần ba lần đánh thắng quân Mông – Nguyên (1258, 1285, 1287–1288)."],
  [4,2,"Hội nghị Diên Hồng được triệu tập dưới triều vua nào?",["Trần Nhân Tông","Lý Thái Tổ","Lê Thánh Tông","Quang Trung"],0,"Vua Trần Nhân Tông hỏi ý kiến các bô lão về kế sách đánh giặc."],
  [4,2,"Người sáng lập nhà Hồ (1400) là:",["Hồ Quý Ly","Trần Thủ Độ","Lê Hoàn","Mạc Đăng Dung"],0,"Hồ Quý Ly lập nhà Hồ, đặt quốc hiệu Đại Ngu."],
  [4,2,"Bộ luật thành văn đầu tiên của nước ta, ban hành thời Lý, có tên là:",["Quốc triều hình luật","Hình thư","Hoàng Việt luật lệ","Luật Gia Long"],1,"Hình thư ban hành năm 1042 dưới thời vua Lý Thái Tông."],
  [4,2,"Văn Miếu được xây dựng ở Thăng Long vào năm 1070 dưới triều vua nào?",["Lý Thánh Tông","Trần Thái Tông","Lê Thái Tổ","Nguyễn Huệ"],0,"Lý Thánh Tông cho dựng Văn Miếu thờ Khổng Tử."],
  [4,1,"Công cụ lao động chủ yếu của người nguyên thủy ở giai đoạn đầu làm bằng:",["đồng","sắt","đá","gỗ nung"],2,"Thời đại đồ đá là giai đoạn dài nhất của xã hội nguyên thủy."],
  [4,2,"Chữ viết của người Ai Cập cổ đại có đặc điểm là chữ:",["tượng hình","chữ cái Latinh","chữ Hán","chữ Phạn"],0,"Chữ tượng hình (hieroglyph) khắc trên đá hoặc viết trên giấy papyrus."],
  [4,1,"Kim tự tháp là công trình kiến trúc nổi tiếng của quốc gia cổ đại nào?",["Ai Cập","Hy Lạp","La Mã","Ấn Độ"],0,"Các kim tự tháp là lăng mộ của pharaoh Ai Cập."],
  [4,2,"Thể chế nhà nước của thành quốc Aten (Hy Lạp cổ đại) là:",["quân chủ chuyên chế","dân chủ chủ nô","phong kiến phân quyền","cộng hòa tư sản"],1,"Aten nổi tiếng với nền dân chủ chủ nô."],
  [4,2,"Bốn phát minh nổi tiếng của Trung Quốc thời cổ trung đại gồm giấy, kĩ thuật in, la bàn và:",["thuốc súng","máy hơi nước","đồng hồ nước","điện thoại"],0,"Giấy, in, la bàn và thuốc súng."],
  [4,3,"Đế quốc Tây La Mã sụp đổ vào năm nào?",null,["476"],"Năm 476, người Giéc-man lật đổ hoàng đế cuối cùng của Tây La Mã."],
  [4,2,"Vương quốc Phù Nam hình thành ở khu vực nào của Việt Nam ngày nay?",["Đồng bằng sông Hồng","Đồng bằng sông Cửu Long","Tây Nguyên","Duyên hải miền Trung"],1,"Phù Nam phát triển ở đồng bằng sông Cửu Long (thế kỉ I – VII)."],
  [4,2,"Lý Bí lập nước Vạn Xuân năm 544 sau cuộc khởi nghĩa bắt đầu vào năm:",null,["542"],"Khởi nghĩa Lý Bí nổ ra năm 542, đến 544 ông xưng Lý Nam Đế, đặt tên nước là Vạn Xuân."],
  [4,2,"Phùng Hưng được nhân dân tôn xưng là:",["Bố Cái Đại Vương","Trưng Vương","Mai Hắc Đế","Lý Nam Đế"],0,"Phùng Hưng khởi nghĩa cuối thế kỉ VIII, được suy tôn là Bố Cái Đại Vương."],
  [4,2,"Năm 905, Khúc Thừa Dụ giành quyền tự chủ bằng cách:",["đánh bại quân Nam Hán trên sông Bạch Đằng","chiếm thành Tống Bình, được triều đình Đường phong chức Tiết độ sứ","lập nước Vạn Xuân","đánh đuổi quân Minh"],1,"Khúc Thừa Dụ nắm quyền ở Tĩnh Hải quân, mở đầu thời tự chủ."],
  [4,2,"Trận Bạch Đằng năm 1288 đánh bại quân Mông – Nguyên do ai chỉ huy?",["Trần Hưng Đạo","Lê Lợi","Ngô Quyền","Lý Thường Kiệt"],0,"Trần Quốc Tuấn (Trần Hưng Đạo) chỉ huy quân dân nhà Trần."],
  [4,2,"Bộ luật nổi tiếng của vua Lê Thánh Tông còn gọi là:",["Luật Hồng Đức (Quốc triều hình luật)","Hình thư","Luật Gia Long","Hoàng Việt luật lệ"],0,"Quốc triều hình luật thời Lê sơ còn gọi là Luật Hồng Đức."],
  [4,2,"Quốc hiệu Đại Việt được đặt vào thời vua nào?",["Lý Thánh Tông","Đinh Tiên Hoàng","Trần Thái Tông","Lê Thái Tổ"],0,"Năm 1054 vua Lý Thánh Tông đổi quốc hiệu thành Đại Việt."],

  /* ---- Ngữ văn ---- */
  [5,1,"Tác giả của “Truyện Kiều” là:",["Nguyễn Du","Nguyễn Trãi","Nguyễn Đình Chiểu","Hồ Xuân Hương"],0,"Nguyễn Du viết Truyện Kiều (tên gốc: Đoạn trường tân thanh)."],
  [5,1,"“Bình Ngô đại cáo” là tác phẩm của:",["Nguyễn Trãi","Lý Thường Kiệt","Trần Quốc Tuấn","Lê Thánh Tông"],0,"Nguyễn Trãi viết năm 1428, được xem là bản tuyên ngôn độc lập thứ hai."],
  [5,2,"“Hịch tướng sĩ” do ai sáng tác?",["Trần Quốc Tuấn","Nguyễn Trãi","Lý Thường Kiệt","Quang Trung"],0,"Trần Quốc Tuấn viết để khích lệ tướng sĩ trước cuộc kháng chiến chống Mông – Nguyên."],
  [5,2,"“Cung oán ngâm khúc” là tác phẩm của:",["Nguyễn Gia Thiều","Đặng Trần Côn","Nguyễn Du","Phạm Đình Hổ"],0,"Nguyễn Gia Thiều sáng tác khúc ngâm bằng thể song thất lục bát."],
  [5,1,"Thể thơ thất ngôn bát cú có bao nhiêu câu trong một bài?",null,["8","tám"],"Một bài gồm 8 câu, mỗi câu 7 chữ."],
  [5,1,"Thể thơ lục bát gồm các cặp câu có số chữ lần lượt là:",["6 và 8","7 và 7","5 và 7","8 và 6"],0,"Câu sáu rồi đến câu tám."],
  [5,1,"Ca dao thuộc loại hình văn học nào?",["Văn học dân gian","Văn học viết","Văn học hiện đại","Văn học nước ngoài"],0,"Ca dao là lời thơ trữ tình dân gian."],
  [5,1,"“Tấm Cám” thuộc thể loại:",["truyện cổ tích","sử thi","truyện ngụ ngôn","thần thoại"],0,"Tấm Cám là truyện cổ tích thần kì."],
  [5,2,"Sử thi “Đăm Săn” là của dân tộc:",["Ê-đê","Kinh","Tày","Chăm"],0,"Đăm Săn là sử thi anh hùng nổi tiếng của người Ê-đê ở Tây Nguyên."],
  [5,1,"Nhà thơ được gọi là “Bà chúa thơ Nôm” là:",["Hồ Xuân Hương","Đoàn Thị Điểm","Bà Huyện Thanh Quan","Ngô Chi Lan"],0,"Hồ Xuân Hương nổi tiếng với thơ Nôm đậm chất dân gian."],
  [5,2,"“Nhật kí trong tù” là tập thơ của:",["Hồ Chí Minh","Tố Hữu","Xuân Diệu","Huy Cận"],0,"Tập thơ chữ Hán Hồ Chí Minh sáng tác trong thời gian bị giam ở Trung Quốc (1942–1943)."],
  [5,1,"Câu “Mặt trời xuống biển như hòn lửa” sử dụng biện pháp tu từ nào?",["So sánh","Nhân hóa","Hoán dụ","Nói quá"],0,"“như” là từ so sánh."],
  [5,2,"“Nam quốc sơn hà” thường được coi là:",["bản tuyên ngôn độc lập đầu tiên của dân tộc","bài ca dao","truyện thần thoại","vở chèo"],0,"Bài thơ gắn với cuộc kháng chiến chống Tống thời Lý."],
  [5,2,"Tác phẩm “Chuyện người con gái Nam Xương” trích từ tập:",["Truyền kì mạn lục","Vũ trung tùy bút","Thượng kinh kí sự","Chinh phụ ngâm"],0,"Nguyễn Dữ viết Truyền kì mạn lục."],
  [5,1,"Tác giả “Lão Hạc” là:",["Nam Cao","Ngô Tất Tố","Nguyễn Công Hoan","Vũ Trọng Phụng"],0,"Nam Cao là nhà văn hiện thực xuất sắc."],
  [5,1,"Có bao nhiêu phương thức biểu đạt cơ bản thường học?",["4","5","6","7"],2,"Tự sự, miêu tả, biểu cảm, nghị luận, thuyết minh, hành chính – công vụ."],
  [5,1,"“Con cò đi đón cơn mưa” là ví dụ về biện pháp tu từ nào?",["Nhân hóa","So sánh","Ẩn dụ","Điệp ngữ"],0,"Gán hành động của người cho con vật: nhân hóa."],
  [5,2,"Thành ngữ “Ăn quả nhớ kẻ trồng cây” nói về:",["lòng biết ơn","sự chăm chỉ","tính tiết kiệm","lòng dũng cảm"],0,"Phải nhớ ơn người đã giúp mình."],
  [5,2,"“Vợ nhặt” là truyện ngắn của:",["Kim Lân","Nam Cao","Nguyễn Tuân","Tô Hoài"],0,"Kim Lân viết về nạn đói năm 1945."],
  [5,2,"“Số đỏ” là tiểu thuyết của:",["Vũ Trọng Phụng","Nam Cao","Nguyên Hồng","Ngô Tất Tố"],0,"Vũ Trọng Phụng là cây bút trào phúng nổi tiếng."],
  [5,2,"Bài thơ “Tây Tiến” là của nhà thơ:",["Quang Dũng","Tố Hữu","Chế Lan Viên","Huy Cận"],0,"Quang Dũng viết năm 1948 về đoàn binh Tây Tiến."],
  [5,3,"“Đại Việt sử kí toàn thư” là bộ sử do ai chủ trì biên soạn đầu tiên (thế kỉ XV) ?",["Ngô Sĩ Liên","Lê Văn Hưu","Phan Huy Chú","Nguyễn Trãi"],0,"Ngô Sĩ Liên biên soạn Đại Việt sử kí toàn thư dưới thời Lê sơ (hoàn thành 1479)."],

  /* ---- Tin học ---- */
  [6,1,"1 byte bằng bao nhiêu bit?",null,["8","tám"],"1 byte = 8 bit."],
  [6,1,"Đổi số nhị phân 1010 sang hệ thập phân được kết quả là bao nhiêu?",null,["10","mười"],"1·8 + 0·4 + 1·2 + 0·1 = 10."],
  [6,1,"Hệ nhị phân chỉ dùng những chữ số nào?",["0 và 1","1 và 2","0 đến 9","0 đến 7"],0,"Máy tính biểu diễn dữ liệu bằng bit 0 và 1."],
  [6,1,"Thiết bị nào sau đây là thiết bị vào?",["Chuột","Màn hình","Máy in","Loa"],0,"Chuột đưa dữ liệu vào máy tính."],
  [6,1,"Windows, Linux, macOS thuộc loại phần mềm nào?",["Hệ điều hành","Trình duyệt","Phần mềm soạn thảo","Phần mềm diệt virus"],0,"Hệ điều hành quản lí phần cứng và chạy các ứng dụng."],
  [6,1,"Python là ngôn ngữ lập trình thuộc loại nào?",["Ngôn ngữ bậc cao","Ngôn ngữ máy","Hợp ngữ (assembly)","Ngôn ngữ đánh dấu"],0,"Python là ngôn ngữ bậc cao, dễ đọc, dễ học."],
  [6,1,"Lệnh nào dùng để in nội dung ra màn hình trong Python?",["print()","input()","show()","write()"],0,"print() hiển thị dữ liệu."],
  [6,1,"Kết quả của biểu thức Python 2**3 là bao nhiêu?",null,["8"],"Toán tử ** là lũy thừa: 2³ = 8."],
  [6,2,"Kết quả của biểu thức Python 7 // 2 là bao nhiêu?",null,["3"],"// là phép chia lấy phần nguyên."],
  [6,2,"Kết quả của biểu thức Python 7 % 2 là bao nhiêu?",null,["1"],"% là phép chia lấy phần dư."],
  [6,2,"Giá trị 3.14 trong Python thuộc kiểu dữ liệu nào?",["int","float","str","bool"],1,"Số có phần thập phân là kiểu float."],
  [6,1,"Câu lệnh nào dùng để lặp với số lần xác định trước?",["for","if","def","import"],0,"Vòng lặp for thường dùng với range()."],
  [6,1,"Từ khóa nào dùng để rẽ nhánh theo điều kiện trong Python?",["if","for","while","print"],0,"Cấu trúc điều kiện dùng if – elif – else."],
  [6,2,"Mật khẩu an toàn nên:",["dài, kết hợp chữ hoa, chữ thường, số và kí hiệu","là ngày sinh của bạn","chỉ gồm 4 chữ số","giống nhau ở mọi tài khoản"],0,"Mật khẩu mạnh khó đoán và không dùng lại nhiều nơi."],
  [6,2,"Lừa đảo giả mạo trang web hoặc tin nhắn để lấy thông tin cá nhân gọi là:",["phishing","firewall","backup","cache"],0,"Phishing đánh lừa người dùng nhập thông tin vào trang giả."],
  [6,1,"Địa chỉ của một trang web (ví dụ https://example.com) gọi là:",["URL","IP","CPU","RAM"],0,"URL là địa chỉ tài nguyên trên Internet."],
  [6,2,"Giao thức truyền trang web có mã hóa an toàn là:",["HTTPS","FTP","HTTP","SMTP"],0,"HTTPS mã hóa dữ liệu giữa trình duyệt và máy chủ."],
  [6,2,"Thuật toán là:",["dãy hữu hạn các bước rõ ràng để giải quyết một bài toán","một chương trình viết bằng Python","một loại phần cứng","tên của một ngôn ngữ lập trình"],0,"Thuật toán có tính hữu hạn, xác định và cho kết quả đúng."],
  [6,2,"1 KB (kilobyte) bằng bao nhiêu byte (theo cách tính nhị phân)?",null,["1024"],"1 KB = 2¹⁰ = 1024 byte."],
  [6,2,"Bộ nhớ nào bị mất dữ liệu khi tắt nguồn điện?",["RAM","Ổ cứng SSD","USB","Thẻ nhớ"],0,"RAM là bộ nhớ tạm thời, mất dữ liệu khi mất điện."],
  [6,1,"Chữ viết tắt AI trong công nghệ là gì?",["Trí tuệ nhân tạo","Internet vạn vật","Điện toán đám mây","Thực tế ảo"],0,"AI = Artificial Intelligence."],
  [6,1,"CPU là:",["bộ xử lí trung tâm","bộ nhớ ngoài","thiết bị ra","phần mềm hệ thống"],0,"CPU thực hiện các lệnh của chương trình."],
  [6,2,"Biến trong lập trình là:",["vùng nhớ có tên dùng để lưu trữ giá trị","một dấu phép toán","một loại tệp","một lỗi cú pháp"],0,"Biến cho phép lưu và thay đổi giá trị trong chương trình."],
  [6,2,"Kết quả của len(\"Python\") trong Python là bao nhiêu?",null,["6"],"Chuỗi “Python” có 6 kí tự."],
  [6,1,"Hàm nào dùng để nhập dữ liệu từ bàn phím trong Python?",["input()","scan()","read()","get()"],0,"input() trả về chuỗi người dùng nhập."],

  /* ---- Kiến thức chung ---- */
  [7,1,"Thủ đô của Nhật Bản là thành phố nào?",["Tokyo","Osaka","Kyoto","Nagoya"],0,"Tokyo là thủ đô của Nhật Bản."],
  [7,1,"Đại dương lớn nhất thế giới là:",["Thái Bình Dương","Đại Tây Dương","Ấn Độ Dương","Bắc Băng Dương"],0,"Thái Bình Dương chiếm khoảng một phần ba diện tích Trái Đất."],
  [7,1,"Hành tinh lớn nhất trong Hệ Mặt Trời là:",["Sao Mộc","Sao Thổ","Trái Đất","Sao Hải Vương"],0,"Sao Mộc (Jupiter) có khối lượng lớn nhất."],
  [7,1,"Đỉnh núi cao nhất Việt Nam là:",["Fansipan","Ngọc Linh","Tây Côn Lĩnh","Bạch Mã"],0,"Fansipan cao khoảng 3143 m, được gọi là “nóc nhà Đông Dương”."],
  [7,1,"Thủ đô của nước Pháp là:",["Paris","Lyon","Marseille","Nice"],0,"Paris là thủ đô của Pháp."],
  [7,2,"Người nổi tiếng với việc hoàn thiện và phổ biến bóng đèn sợi đốt là:",["Thomas Edison","Isaac Newton","Albert Einstein","Nikola Tesla"],0,"Thomas Edison cải tiến bóng đèn sợi đốt thực dụng."],
  [7,1,"Nước được cấu tạo từ những nguyên tố nào?",["Hydro và oxy","Hydro và nitơ","Oxy và carbon","Carbon và nitơ"],0,"Công thức H₂O."],
  [7,1,"Châu lục lớn nhất thế giới là:",["châu Á","châu Phi","châu Mỹ","châu Âu"],0,"Châu Á có diện tích và dân số lớn nhất."],
  [7,2,"Kim loại nào ở thể lỏng ở nhiệt độ phòng?",["Thủy ngân","Sắt","Đồng","Nhôm"],0,"Thủy ngân (Hg) là kim loại lỏng ở điều kiện thường."],
  [7,1,"Một đội bóng đá có bao nhiêu cầu thủ trên sân (kể cả thủ môn)?",null,["11","mười một"],"Mỗi đội có 11 cầu thủ trên sân."],
  [7,1,"Thế vận hội Olympic mùa hè tổ chức bao nhiêu năm một lần?",null,["4","bốn"],"Cứ bốn năm một lần."],
  [7,1,"Công trình biểu tượng của Paris là:",["tháp Eiffel","tháp nghiêng Pisa","tượng Nữ thần Tự do","Đấu trường La Mã"],0,"Tháp Eiffel hoàn thành năm 1889."],
  [7,1,"Vịnh Hạ Long thuộc tỉnh nào của Việt Nam?",["Quảng Ninh","Hải Phòng","Thanh Hóa","Quảng Bình"],0,"Vịnh Hạ Long ở Quảng Ninh, là di sản thiên nhiên thế giới."],
  [7,2,"Kinh đô Huế là kinh đô của triều đại nào?",["Nhà Nguyễn","Nhà Lý","Nhà Trần","Nhà Lê"],0,"Huế là kinh đô nhà Nguyễn (1802–1945)."],
  [7,1,"Quốc khánh nước Cộng hòa xã hội chủ nghĩa Việt Nam là ngày:",["2 tháng 9","30 tháng 4","19 tháng 8","1 tháng 5"],0,"Ngày 2/9/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn độc lập."],
  [7,2,"Tốc độ ánh sáng trong chân không xấp xỉ bao nhiêu nghìn km/s? (làm tròn)",null,["300","300000"],"c ≈ 3·10⁸ m/s = 300 000 km/s."],
  [7,1,"Hành tinh gần Mặt Trời nhất là:",["Sao Thủy","Sao Kim","Trái Đất","Sao Hỏa"],0,"Sao Thủy (Mercury)."],
  [7,1,"Ngôn ngữ chính thức của Brazil là:",["tiếng Bồ Đào Nha","tiếng Tây Ban Nha","tiếng Anh","tiếng Pháp"],0,"Brazil từng là thuộc địa của Bồ Đào Nha."],
  [7,1,"Kim tự tháp Giza nằm ở quốc gia nào?",["Ai Cập","Mexico","Hy Lạp","Ấn Độ"],0,"Giza ở gần Cairo, Ai Cập."],
  [7,1,"Cơ quan bơm máu đi khắp cơ thể là:",["tim","phổi","gan","thận"],0,"Tim co bóp đẩy máu vào hệ tuần hoàn."],
  [7,1,"Đơn vị đo tần số là:",["Hz","N","J","W"],0,"Hertz (Hz) = số dao động trong một giây."],
  [7,1,"Một năm nhuận có bao nhiêu ngày?",null,["366"],"Năm nhuận có thêm ngày 29/2."],
  [7,1,"Châu lục nhỏ nhất thế giới là:",["châu Đại Dương","châu Âu","châu Nam Cực","châu Phi"],0,"Châu Đại Dương có diện tích nhỏ nhất."],
  [7,1,"Gấu trúc khổng lồ sống chủ yếu ở quốc gia nào?",["Trung Quốc","Ấn Độ","Nhật Bản","Việt Nam"],0,"Gấu trúc là biểu tượng của Trung Quốc."],

  /* ---- Tiếng Anh ---- */
  [8,1,"She ___ to school every day.",["go","goes","going","gone"],1,"Chủ ngữ ngôi thứ ba số ít ở thì hiện tại đơn: goes."],
  [8,1,"They ___ football yesterday.",["play","plays","played","playing"],2,"Yesterday → thì quá khứ đơn: played."],
  [8,1,"The plural of “child” is:",["childs","children","childes","childrens"],1,"Child → children (danh từ bất quy tắc)."],
  [8,1,"The opposite of “hot” is:",null,["cold"],"hot ↔ cold."],
  [8,2,"I have lived here ___ 2015.",["for","since","in","at"],1,"Since + mốc thời gian; for + khoảng thời gian."],
  [8,2,"If it rains tomorrow, we ___ at home.",["stay","will stay","stayed","would stay"],1,"Câu điều kiện loại 1: If + hiện tại đơn, will + V."],
  [8,1,"The comparative form of “good” is:",["gooder","better","best","more good"],1,"good → better → best."],
  [8,1,"He is ___ than his brother.",["tall","taller","tallest","more tall"],1,"Tính từ ngắn: thêm -er."],
  [8,1,"The past tense of “buy” is:",null,["bought"],"buy – bought – bought."],
  [8,1,"There ___ a book on the table.",["is","are","be","were"],0,"There is + danh từ số ít."],
  [8,2,"She is interested ___ music.",["in","on","at","for"],0,"be interested in."],
  [8,2,"I'm looking forward to ___ you.",["see","seeing","saw","seen"],1,"look forward to + V-ing."],
  [8,2,"The novel ___ by Nam Cao.",["wrote","was written","has wrote","is writing"],1,"Câu bị động quá khứ: was/were + V3."],
  [8,3,"He asked me where I ___.",["live","lived","am living","will live"],1,"Câu tường thuật lùi thì: live → lived."],
  [8,1,"A synonym of “big” is:",["small","large","thin","short"],1,"big ≈ large."],
  [8,1,"How ___ students are there in your class?",["much","many","a lot","few of"],1,"Dùng many với danh từ đếm được số nhiều."],
  [8,1,"She is ___ honest girl.",["a","an","the","(không dùng mạo từ)"],1,"honest bắt đầu bằng âm nguyên âm /ɒ/ nên dùng an."],
  [8,2,"I didn't go out ___ it was raining.",["because","so","but","although"],0,"because chỉ nguyên nhân."],
  [8,2,"Look! The bus ___.",["comes","is coming","came","has come"],1,"Look! → thì hiện tại tiếp diễn."],
  [8,2,"The past participle of “write” is:",null,["written"],"write – wrote – written."],
  [8,3,"Neither Tom nor his friends ___ here.",["is","are","was","be"],1,"Động từ chia theo chủ ngữ gần nhất (his friends)."],
  [8,2,"The man ___ lives next door is a doctor.",["who","which","whose","where"],0,"who thay thế cho người, làm chủ ngữ."],
  [8,3,"I wish I ___ a bird.",["am","was","were","will be"],2,"Câu ước không có thật ở hiện tại: wish + were."],
  [8,2,"“Unless” có nghĩa là:",["if not","because","although","when"],0,"Unless = if … not."],
  [8,3,"She suggested ___ to the cinema.",["go","going","to go","went"],1,"suggest + V-ing."],
  [8,2,"The phrasal verb “give up” means:",["bắt đầu","từ bỏ","hy vọng","trao tặng"],1,"give up = stop trying, từ bỏ."],
  [8,3,"I ___ breakfast when the phone rang.",["had","was having","have had","am having"],1,"Hành động đang diễn ra thì bị xen ngang: quá khứ tiếp diễn."]
 ];
 const seen=new Set(Q.map(q=>String(q[2]).trim().toLowerCase()));
 let added=0;
 N.forEach(q=>{const k=String(q[2]).trim().toLowerCase();if(seen.has(k))return;seen.add(k);Q.push(q);added++});
 const used=new Set(Q.filter(q=>q.id).map(q=>q.id));
 Q.forEach(q=>{if(q.id)return;let h=5381;for(const c of q[0]+'|'+q[2])h=((h<<5)+h+c.charCodeAt(0))>>>0;let id='U'+h.toString(36);while(used.has(id))id+='x';used.add(id);q.id=id});
 window.__packAdded=added;
})();

/* ===== 📊 Thống kê học tập và 🔥 Chuỗi ngày học ===== */
(function(){
 const day=t=>{const d=new Date(t==null?Date.now():t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const ensure=()=>{if(!S.act||typeof S.act!=='object')S.act={};if(!S.stk||typeof S.stk!=='object')S.stk={n:0,best:0,last:'',claimed:[]};if(!Array.isArray(S.stk.claimed))S.stk.claimed=[]};
 const MS=[[3,150,0],[7,400,2],[14,900,5],[30,2500,12]];
 function mark(c){
  ensure();const d=day(),st=S.stk;S.act[d]=(S.act[d]||0)+(c||1);
  if(st.last!==d){st.n=st.last===day(Date.now()-864e5)?(st.n||0)+1:1;if(st.n===1)st.claimed=[];st.last=d;st.best=Math.max(st.best||0,st.n)}
  const keys=Object.keys(S.act).sort();while(keys.length>60)delete S.act[keys.shift()];
 }
 window.__markActive=mark;
 const cur=()=>{ensure();const st=S.stk,d=day();return st.last===d||st.last===day(Date.now()-864e5)?st.n||0:0};
 window.__cur=cur;
 const _ans=ans;ans=function(){const was=B&&B.ph;const r=_ans.apply(this,arguments);try{if(was!=='f'&&B&&B.ph==='f'){mark();save()}}catch(e){}return r};

 /* Tính cả câu trả lời trong phòng riêng, PvP và đấu hạng vào chuỗi/thống kê hoạt động. */
 ['partyAnswer','pvpAnswer','rpvpAnswer','mtAns'].forEach(nm=>{
  const fn=window[nm];if(typeof fn!=='function')return;let t=0;
  window[nm]=function(){const r=fn.apply(this,arguments);const now=Date.now();if(now-t>700){t=now;try{mark();save()}catch(e){}}return r};
 });
 window.streakScr=function(){
  ensure();const st=S.stk,n=cur(),today=S.act[day()]||0;
  const dots=[...Array(14)].map((_,i)=>{const t=day(Date.now()-(13-i)*864e5),on=(S.act[t]||0)>0;return '<span title="'+t+'" style="display:inline-block;width:22px;height:22px;margin:3px;border-radius:50%;background:'+(on?'#f08a24':'#8884')+';box-shadow:'+(on?'0 0 8px #f08a2488':'none')+'"></span>'}).join('');
  app.innerHTML=H()+'<button class=l onclick=home()>← Menu</button><div class=c><h2>🔥 Chuỗi học '+n+' ngày</h2><p class=mu>Mỗi ngày chỉ cần trả lời ít nhất 1 câu hỏi để giữ chuỗi. Kỷ lục của bạn: <b>'+(st.best||0)+'</b> ngày. Hôm nay đã trả lời: <b>'+today+'</b> câu.</p><div>'+dots+'</div><p class=mu>14 ngày gần nhất (cam là có học)</p></div>'+
  '<div class=c><h3>🎁 Quà mốc chuỗi</h3>'+MS.map(m=>{const done=st.claimed.includes(m[0]),can=n>=m[0]&&!done;return '<div class=row style="margin:8px 0"><span>'+m[0]+' ngày · +'+m[1]+' vàng'+(m[2]?' · +'+m[2]+' quặng':'')+'</span>'+(done?'<small>✓ Đã nhận</small>':'<button '+(can?'class=b':'disabled')+' onclick="streakClaim('+m[0]+')">'+(can?'Nhận':'Chưa đủ')+'</button>')+'</div>'}).join('')+'</div>';
 };
 window.streakClaim=function(m){
  ensure();const r=MS.find(x=>x[0]===m);if(!r||S.stk.claimed.includes(m)||cur()<m)return;
  S.stk.claimed.push(m);S.gold=(S.gold||0)+r[1];S.ore=(S.ore||0)+r[2];save();streakScr();
 };

 window.statsScr=function(){
  ensure();const sub=new Map(Q.map(q=>[q.id,q[0]])),R=SJ.map(()=>0),Wr=SJ.map(()=>0),seen=SJ.map(()=>0),tot=SJ.map((_,i)=>Q.filter(q=>q[0]===i&&q.st!=='p'&&q.st!=='x').length);
  Object.keys(S.qs||{}).forEach(id=>{const i=sub.get(id);if(i==null)return;const r=S.qs[id];R[i]+=r[1]||0;Wr[i]+=r[2]||0;if((r[1]||0)+(r[2]||0)>0)seen[i]++});
  const all=R.reduce((a,v)=>a+v,0),bad=Wr.reduce((a,v)=>a+v,0),acc=all+bad?Math.round(100*all/(all+bad)):0;
  let weak=-1,wa=101;SJ.forEach((_,i)=>{const n=R[i]+Wr[i];if(n>=5){const a=100*R[i]/n;if(a<wa){wa=a;weak=i}}});
  const bar=(pc,col)=>'<div style="height:10px;border-radius:6px;background:#8883;overflow:hidden"><div style="height:100%;width:'+pc+'%;background:'+col+';transition:width .8s"></div></div>';
  const days=[...Array(7)].map((_,i)=>{const t=day(Date.now()-(6-i)*864e5);return [t.slice(5),S.act[t]||0]}),mx=Math.max(5,...days.map(d=>d[1]));
  app.innerHTML=H()+'<button class=l onclick=home()>← Menu</button><div class=c><h2>📊 Thống kê học tập</h2><p>Đã trả lời đúng <b>'+all+'</b> · sai <b>'+bad+'</b> · chính xác <b>'+acc+'%</b> · chuỗi học <b>'+cur()+'</b> ngày</p>'+
  (weak>=0?'<p>🎯 Môn nên ôn thêm: <b>'+pEsc(SJ[weak][0])+'</b> (chính xác '+Math.round(wa)+'%) <button class=b onclick="statsPractice('+weak+')">Luyện ngay</button></p>':'<p class=mu>Trả lời thêm vài câu mỗi môn (từ 5 câu) để game gợi ý môn cần ôn.</p>')+'</div>'+
  '<div class=c><h3>Theo từng môn</h3>'+SJ.map((j,i)=>{const n=R[i]+Wr[i],a=n?Math.round(100*R[i]/n):0;return '<div style="margin:12px 0"><div class=row><b>'+j[1]+' '+pEsc(j[0])+'</b><small>'+(n?a+'% đúng · '+R[i]+'/'+n:'chưa có dữ liệu')+' · đã gặp '+seen[i]+'/'+tot[i]+' câu</small></div>'+bar(a,a>=75?'#35b46a':a>=50?'#e0a030':'#e0524d')+'</div>'}).join('')+'</div>'+
  '<div class=c><h3>7 ngày gần nhất (số câu đã trả lời)</h3><div style="display:flex;gap:8px;align-items:flex-end;height:120px">'+days.map(d=>'<div style="flex:1;text-align:center"><div style="height:'+Math.round(90*d[1]/mx)+'px;min-height:3px;border-radius:6px 6px 0 0;background:linear-gradient(#f0b840,#f08a24)"></div><small>'+d[0]+'</small><br><small>'+d[1]+'</small></div>').join('')+'</div></div>';
 };
 window.statsPractice=function(i){taScr();const c=document.querySelector('#tasub input[value="'+i+'"]');if(c)c.checked=true};

 const hm=home;home=function(){hm();
  const g=app.querySelectorAll('.game-home-actions')[1];
  if(!g||g.querySelector('[onclick="statsScr()"]'))return;
  const card=(fn,ico,t,sub)=>'<button onclick="'+fn+'"><span class="g-ico">'+ico+'</span><span><b>'+t+'</b><small>'+sub+'</small></span></button>';
  g.insertAdjacentHTML('beforeend',card('streakScr()','🔥','Chuỗi ngày học',cur()?cur()+' ngày liên tiếp · nhận quà theo mốc':'Học mỗi ngày để nhận quà')+card('statsScr()','📊','Thống kê học tập','Độ chính xác từng môn, môn cần ôn'));
 };
})();

/* ===== Giao diện v2: tab Giao diện, nút đổi màu theo nền, gọn trên điện thoại, logo, cài ứng dụng ===== */
(function(){
 const root=document.documentElement,OLD='dtnt-ui-settings-v1';
 const PAL={teal:['#6fa9ae','#79b5b5','#285e65'],blue:['#547cae','#7198c4','#244e80'],violet:['#786ba8','#9b8bc2','#514477'],rose:['#b87582','#d4979f','#884957'],amber:['#a98750','#c5a66e','#765a2e']};
 const DEF={theme:'light',accent:'teal',background:'aurora',motion:'full',sidebar:'wide'};
 const readOld=()=>{try{return {...DEF,...JSON.parse(localStorage.getItem(OLD)||'{}')}}catch(e){return {...DEF}}};
 function applyOld(c){
  root.dataset.theme=c.theme;root.dataset.motion=c.motion;root.dataset.background=c.background;document.body.dataset.bg=c.background;
  const p=PAL[c.accent]||PAL.teal;root.style.setProperty('--nav-a',p[0]);root.style.setProperty('--nav-b',p[1]);root.style.setProperty('--nav-ink',p[2]);
  document.body.classList.toggle('ui-motion-off',c.motion==='off');document.body.classList.toggle('ui-motion-soft',c.motion==='soft');
  try{localStorage.setItem(OLD,JSON.stringify(c))}catch(e){}
 }
 const setOld=(k,v)=>{const c=readOld();c[k]=v;applyOld(c)};

 /* ---- CSS: nút luôn nhìn rõ trên mọi nền và cả hai chế độ sáng/tối; gọn trên điện thoại ---- */
 const st=document.createElement('style');st.id='ui2-css';
 st.textContent=`
 /* khung chính tính cả padding vào chiều rộng: tránh tràn ngang ~24px trên điện thoại */
 #app.w{box-sizing:border-box}
 html,body{overflow-x:hidden}
 /* tên game ở góc phải, số liệu người chơi bên trái (chừa chỗ nút menu) */
 .top{flex-direction:row-reverse;align-items:center;padding-left:58px;font-family:inherit}
 .top b{display:inline-flex;align-items:center;gap:8px;font-size:1rem;text-align:right}
 .top b img.logo{width:26px;height:26px;border-radius:7px}
 body:not(.ui-motion-off) .top b{background-image:none!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;animation:none!important;-webkit-text-fill-color:currentColor!important;color:var(--ink)!important}
 /* nút chính đổi theo màu nền, chữ tự chọn đen/trắng cho đủ tương phản */
 body .b{background:var(--ac);color:var(--ac-ink,var(--bg));border-color:color-mix(in srgb,var(--ac) 70%,#000);box-shadow:0 2px 0 color-mix(in srgb,var(--ac) 60%,#000)}
 body .b:disabled{box-shadow:none}
 /* nút thường: nền đặc, chữ theo chế độ sáng/tối, không bao giờ chìm vào nền cảnh */
 body #app button:not([class]){background:var(--tb);color:var(--ink);border:1px solid var(--ln)}
 body #app .l{background:var(--tb);color:var(--ink);border:1px solid var(--ln);border-radius:999px;padding:6px 14px}
 body .o,body .tile{background:color-mix(in srgb,var(--pn) 96%,transparent);color:var(--ink)}
 body #app button:disabled{opacity:.55}
 /* thẻ chọn chế độ: chữ luôn đọc được ở cả hai chế độ */
 .game-home-actions button b,.game-home-actions button small{color:var(--ink)!important}
 .game-home-actions button small{color:var(--mu)!important}
 :root[data-theme=dark] .game-home-actions button{background:linear-gradient(145deg,#232c52,#1b2240)!important;border-color:#3b4780!important}
 :root[data-theme=dark] .game-home-actions .g-ico{background:#2f3a6c!important}
 .game-home-section h2,.game-home-section>p{color:var(--ink)}
 /* chữ phụ luôn đọc được: thẻ kỹ năng nền tối, chữ nhỏ không dưới 12px, màu hạng trên nền sáng */
 .st-map small,.st-node small{color:#cbd5f1!important;opacity:1!important}
 #app small{font-size:max(12px,.8rem)}
 .st-tabs button.sel small{color:#101a2e!important}
 .card.mini .cr,.card.mini b,.game-home-kicker{font-size:12px!important}
 :root[data-theme=light] #app [style*="#b08d57"],:root[data-theme=light] #app [style*="#b8c0cc"],:root[data-theme=light] #app [style*="#e6b34e"],:root[data-theme=light] #app [style*="#6fd3d0"]{filter:brightness(.6) saturate(1.3)}
 .chip{border-radius:999px;padding:8px 14px;margin:3px;background:var(--tb);color:var(--ink);border:1px solid var(--ln)}
 body #app .chip.on{background:var(--ac);color:var(--ac-ink,var(--bg));border-color:var(--ac);font-weight:700}
 .ui2 h3{margin:16px 0 4px}
 .ui2 .row2{display:flex;flex-wrap:wrap;gap:2px}
 .ui2 .dot{width:34px;height:34px;border-radius:50%;margin:4px;padding:0;border:3px solid transparent}
 .ui2 .dot.on{border-color:var(--ink)}
 /* điện thoại: ít nút hơn, nút lớn dễ bấm */
 @media(max-width:640px){
  .w{padding:8px}
  .game-home-hero button[onclick="partyMenu()"]{display:none}
  .game-home-hero{padding:16px!important}
  .game-home-hero h1{font-size:1.45rem!important}
  .game-home-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
  .game-home-actions button{padding:12px 10px!important;min-height:64px;margin:0!important}
  .game-home-actions button small{display:none!important}
  .game-home-actions .g-ico{width:36px!important;height:36px!important;font-size:20px!important}
  .game-home-actions button b{font-size:.95rem}
  .game-home-section{padding:12px!important}
  #app button:not(.rl):not(.pip):not(.dot){min-height:42px}
  input,select,textarea{font-size:16px!important}
  .top{padding-left:54px;font-size:.85rem}
  .top b{font-size:.9rem}
  .fx-tiles{grid-template-columns:repeat(3,1fr)!important}
 }
 @supports(height:100dvh){#app.w{min-height:100dvh}}
 `;
 document.head.appendChild(st);

 /* ---- logo ở thanh trên và menu ---- */
 const logo=()=>{document.querySelectorAll('.top b:not([data-logo])').forEach(b=>{b.dataset.logo=1;b.innerHTML='<img class=logo src=/icon.svg alt=""> Đấu Trường Tri Thức'})};
 const appEl=document.getElementById('app');
 if(appEl)new MutationObserver(logo).observe(appEl,{childList:true});
 logo();

 /* ---- cài ứng dụng (PWA) ---- */
 let dp=null;
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e});
 addEventListener('appinstalled',()=>{dp=null});
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const ios=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 window.installApp=async function(){
  if(dp){dp.prompt();try{await dp.userChoice}catch(e){}dp=null;return}
  alert(ios()?'Trên iPhone/iPad: mở bằng Safari, bấm nút Chia sẻ (hình vuông có mũi tên) rồi chọn “Thêm vào Màn hình chính”.':'Mở menu của trình duyệt (dấu ⋮ hoặc ⋯) rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.');
 };
 if('serviceWorker' in navigator&&/^https?:/.test(location.protocol))addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

 /* ---- tab Giao diện (thay cho cửa sổ nổi) ---- */
 const chip=(g,v,label,cur)=>'<button class="chip'+(String(cur)===String(v)?' on':'')+'" data-g="'+g+'" data-v="'+v+'">'+label+'</button>';
 window.uiScr=function(){
  const X=window.__fx,o=readOld(),c=X.cfg;
  app.innerHTML=H()+'<button class=l onclick=home()>← Menu</button><div class="c ui2"><h2>🎨 Giao diện</h2>'+
  '<h3>Chế độ</h3><div class=row2>'+chip('old:theme','light','☀️ Sáng',o.theme)+chip('old:theme','dark','🌙 Tối',o.theme)+'</div>'+
  '<h3>Chủ đề cảnh</h3><div class="fx-tiles">'+Object.keys(X.SC).map(id=>'<button type=button class="fx-tile'+(c.scene===id?' on':'')+'" data-scene="'+id+'" style="background:'+X.SC[id].prev+'"><span>'+X.SC[id].ico+'</span><b>'+X.SC[id].name+'</b></button>').join('')+'</div>'+
  '<div id=ui2-up style="'+(c.scene==='custom'?'':'display:none')+'"><input type=file accept="image/*" id=ui2-file> <button id=ui2-clr>Xóa ảnh</button></div>'+
  '<h3>Độ trong của khung</h3><div class=row2>'+chip('fx:panel','solid','Đặc',c.panel)+chip('fx:panel','mid','Vừa',c.panel)+chip('fx:panel','clear','Trong (thấy nền rõ)',c.panel)+'</div>'+
  '<h3>Hiệu ứng chuyển động</h3><div class=row2>'+chip('old:motion','full','Đầy đủ',o.motion)+chip('old:motion','soft','Nhẹ nhàng',o.motion)+chip('old:motion','off','Tắt',o.motion)+'</div>'+
  '<h3>Hạt trên nền (lá, tuyết, sao…)</h3><div class=row2>'+chip('fx:particles','on','Bật',c.particles)+chip('fx:particles','off','Tắt',c.particles)+'</div>'+
  '<h3>Cỡ chữ</h3><div class=row2>'+chip('fx:font','90','Nhỏ',c.font)+chip('fx:font','100','Vừa',c.font)+chip('fx:font','112','Lớn',c.font)+chip('fx:font','125','Rất lớn',c.font)+'</div>'+
  '<h3>Vệt sáng theo chuột (máy tính)</h3><div class=row2>'+chip('fx:trail','off','Tắt',c.trail)+chip('fx:trail','on','Bật',c.trail)+'</div>'+
  '<h3>Màu thanh menu</h3><div class=row2>'+Object.keys(PAL).map(k=>'<button class="dot'+(o.accent===k?' on':'')+'" data-g="old:accent" data-v="'+k+'" style="background:'+PAL[k][2]+'" aria-label="'+k+'"></button>').join('')+'</div>'+
  '<h3>Nền màu (khi không dùng cảnh)</h3><div class=row2>'+chip('old:background','aurora','Cực quang',o.background)+chip('old:background','sunset','Hoàng hôn',o.background)+chip('old:background','forest','Xanh lá',o.background)+chip('old:background','none','Trơn',o.background)+'</div>'+
  (standalone()?'':'<h3>Ứng dụng</h3><p class=mu>Cài game lên màn hình chính để mở nhanh như một ứng dụng.</p><button class=b onclick=installApp()>📲 Cài ứng dụng</button>')+
  '<p style="margin-top:18px"><button id=ui2-reset>Đặt lại giao diện</button></p></div>';
 };
 document.addEventListener('click',e=>{
  const sb=e.target.closest&&e.target.closest('#world-settings-launch');
  if(sb){e.stopImmediatePropagation();e.preventDefault();
   const nav=document.getElementById('world-sidebar'),tg=document.getElementById('world-menu-toggle');if(nav&&nav.classList.contains('ws-open')&&tg)tg.click();
   if(typeof B!=='undefined'&&B&&B.iv)clearInterval(B.iv);uiScr();return}
  const X=window.__fx;if(!X)return;
  const ch=e.target.closest&&e.target.closest('#app [data-g]');
  if(ch){
   const [kind,k]=ch.dataset.g.split(':'),v=ch.dataset.v;
   if(kind==='old')setOld(k,v);else{X.cfg[k]=v;X.save();if(k==='font')X.applyFont();X.render()}
   ch.parentElement.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x===ch));return}
  const t=e.target.closest&&e.target.closest('#app .fx-tile');
  if(t){
   const id=t.dataset.scene,up=document.getElementById('ui2-up');X.cfg.scene=id;
   document.querySelectorAll('#app .fx-tile').forEach(x=>x.classList.toggle('on',x===t));
   if(up)up.style.display=id==='custom'?'':'none';
   if(id==='custom'&&!X.getImg()){const f=document.getElementById('ui2-file');if(f)f.click();return}
   X.save();X.render();return}
  if(e.target.id==='ui2-clr'){try{localStorage.removeItem(X.KEY+'-img')}catch(x){}if(X.cfg.scene==='custom'){X.cfg.scene='default';X.save();X.render();document.querySelectorAll('#app .fx-tile').forEach(x=>x.classList.toggle('on',x.dataset.scene==='default'))}return}
  if(e.target.id==='ui2-reset'){
   Object.assign(X.cfg,X.D);X.save();applyOld({...DEF,theme:readOld().theme});X.applyFont();X.render();uiScr()}
 },true);
 document.addEventListener('change',async e=>{
  if(e.target.id!=='ui2-file')return;const X=window.__fx,f=e.target.files&&e.target.files[0];if(!f)return;
  try{const d=await X.resizeToDataUrl(f);localStorage.setItem(X.KEY+'-img',d);X.cfg.scene='custom';X.save();X.render();document.querySelectorAll('#app .fx-tile').forEach(x=>x.classList.toggle('on',x.dataset.scene==='custom'))}
  catch(err){alert('Không dùng được ảnh này. Hãy thử ảnh khác hoặc nhỏ hơn.')}
 });

 /* ---- menu chính gọn hơn: gộp thẻ trùng ---- */
 const hm=home;home=function(){hm();
  const g=app.querySelectorAll('.game-home-actions');if(g.length<2)return;
  const q=(gr,fn)=>gr.querySelector('[onclick="'+fn+'"]'),g0=g[0],g1=g[1];
  const deep=q(g0,'deepScr(0)');
  if(deep&&!deep.dataset.done){deep.dataset.done=1;const sp=deep.querySelectorAll('span');if(sp[1]){sp[1].innerHTML='<b>Chặng khó</b><small>Vực sâu &amp; Đỉnh cao · 72 màn</small>'}const g2=deep.querySelector('.g-ico');if(g2)g2.textContent='🌋'}
  const d1=q(g0,'deepScr(1)');if(d1)d1.remove();
  const nb=q(g0,'notebookScr()');if(nb)g1.appendChild(nb);
  const sk=q(g1,'streakScr()');if(sk)sk.remove();
  [...g1.querySelectorAll('button')].forEach(b=>{if(/^char\(/.test(b.getAttribute('onclick')||''))b.remove()});
  if(!standalone()&&!q(g1,'installApp()'))g1.insertAdjacentHTML('beforeend','<button onclick="installApp()"><span class="g-ico">📲</span><span><b>Cài ứng dụng</b><small>Mở nhanh từ màn hình chính</small></span></button>');
 };
 /* Thống kê: thêm lối vào chuỗi ngày học */
 const _st=window.statsScr;
 if(_st)window.statsScr=statsScr=function(){_st();const c=app.querySelector('.c'),n=window.__cur?window.__cur():0;if(c)c.insertAdjacentHTML('beforeend','<p><button onclick=streakScr()>🔥 Chuỗi học '+n+' ngày · xem quà theo mốc</button></p>')};
})();

/* ===== Gói câu hỏi bổ sung 2 (không có Toán) ===== */
(function(){
 const N=[
  /* ---- Vật lí ---- */
  [1,1,"Đơn vị của lực trong hệ SI là:",["newton (N)","jun (J)","oát (W)","pascal (Pa)"],0,"Lực đo bằng newton, kí hiệu N."],
  [1,1,"Đơn vị của công trong hệ SI là:",["jun (J)","newton (N)","oát (W)","kilôgam (kg)"],0,"Công đo bằng jun."],
  [1,1,"Đơn vị của công suất trong hệ SI là:",["oát (W)","jun (J)","niutơn (N)","vôn (V)"],0,"Công suất đo bằng oát, 1 W = 1 J/s."],
  [1,2,"Theo định luật II Newton, biểu thức nào đúng?",["F = ma","F = mv","F = m/a","F = a/m"],0,"Gia tốc tỉ lệ thuận với lực tác dụng và tỉ lệ nghịch với khối lượng: a = F/m."],
  [1,2,"Vật có khối lượng 5 kg ở nơi có g = 10 m/s² thì trọng lượng là bao nhiêu niutơn?",null,["50"],"P = mg = 5·10 = 50 N."],
  [1,2,"Động năng của vật khối lượng 2 kg chuyển động với vận tốc 3 m/s là bao nhiêu jun?",null,["9"],"Wđ = ½mv² = ½·2·3² = 9 J."],
  [1,1,"Chuyển động thẳng đều có gia tốc bằng:",["0","hằng số khác 0","tăng dần","giảm dần"],0,"Vận tốc không đổi nên gia tốc a = 0."],
  [1,2,"Định luật I Newton cho biết vật không chịu lực tác dụng (hoặc các lực cân bằng) sẽ:",["giữ nguyên trạng thái đứng yên hoặc chuyển động thẳng đều","luôn chuyển động chậm dần","luôn dừng lại","quay tròn đều"],0,"Đó là quán tính của vật."],
  [1,2,"Động lượng của vật được tính bằng công thức:",["p = mv","p = m/v","p = ma","p = mgh"],0,"Động lượng có đơn vị kg·m/s."],

  /* ---- Hóa học ---- */
  [2,1,"Khí nào làm đục nước vôi trong?",["CO₂","O₂","N₂","H₂"],0,"CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O."],
  [2,1,"Dung dịch có pH nhỏ hơn 7 là dung dịch:",["axit","bazơ","trung tính","muối ăn tinh khiết"],0,"pH < 7: axit; pH = 7: trung tính; pH > 7: bazơ."],
  [2,1,"Công thức hóa học của axit sunfuric là gì?",null,["H2SO4","h2so4"],"Axit sunfuric: H₂SO₄."],
  [2,1,"Nguyên tố Na thuộc nhóm kim loại nào?",["kim loại kiềm","kim loại kiềm thổ","halogen","khí hiếm"],0,"Na ở nhóm IA: kim loại kiềm."],
  [2,1,"Nguyên tử của các nguyên tố nhóm IA có mấy electron ở lớp ngoài cùng?",["1","2","7","8"],0,"Nhóm IA có 1 electron lớp ngoài cùng."],
  [2,1,"Khí nhẹ nhất trong các chất khí là:",["H₂","He","N₂","CH₄"],0,"Hiđro có khối lượng mol 2 g/mol, nhẹ nhất."],
  [2,1,"Phản ứng giữa axit và bazơ tạo muối và nước gọi là phản ứng:",["trung hòa","phân hủy","thế","oxi hóa"],0,"Ví dụ HCl + NaOH → NaCl + H₂O."],
  [2,1,"Nguyên tử khối của cacbon (C) là bao nhiêu?",null,["12"],"C = 12."],
  [2,1,"Dung dịch làm quỳ tím hóa xanh là dung dịch:",["bazơ","axit","muối trung tính","nước nguyên chất"],0,"Bazơ làm quỳ tím chuyển xanh."],
  [2,1,"Công thức hóa học của metan là:",["CH₄","C₂H₄","C₂H₂","C₆H₆"],0,"Metan là hiđrocacbon đơn giản nhất."],

  /* ---- Sinh học ---- */
  [3,1,"Cơ quan hô hấp chính của người là:",["phổi","tim","gan","dạ dày"],0,"Phổi thực hiện trao đổi khí O₂ và CO₂."],
  [3,2,"Vật chất di truyền (DNA) của tế bào nhân thực nằm chủ yếu ở:",["nhân tế bào","màng sinh chất","không bào","ribosome"],0,"DNA tập trung trong nhân, ngoài ra có ở ti thể và lục lạp."],
  [3,1,"Quang hợp ở cây xanh thải ra khí:",["oxygen","carbon dioxide","nitrogen","hydrogen"],0,"6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂."],
  [3,1,"Đơn vị cấu tạo của hệ thần kinh là:",["nơron","hồng cầu","tế bào biểu bì","tế bào mỡ"],0,"Nơron dẫn truyền xung thần kinh."],
  [3,2,"Quá trình thoát hơi nước ở lá chủ yếu diễn ra qua:",["khí khổng","rễ","thân","hoa"],0,"Khí khổng đóng mở điều chỉnh thoát hơi nước."],
  [3,2,"Enzyme amylase trong nước bọt biến đổi:",["tinh bột","protein","lipid","vitamin"],0,"Amylase thủy phân tinh bột thành đường."],
  [3,2,"Loại tế bào nào ở người trưởng thành không có nhân?",["hồng cầu","bạch cầu","tế bào thần kinh","tế bào cơ"],0,"Hồng cầu trưởng thành không có nhân."],
  [3,3,"Cá ép bám vào cá lớn để di chuyển và kiếm thức ăn là mối quan hệ:",["hội sinh","cộng sinh","kí sinh","cạnh tranh"],0,"Cá ép có lợi, cá lớn không bị hại cũng không có lợi: hội sinh."],
  [3,1,"Trong chuỗi thức ăn cỏ → châu chấu → ếch → rắn, sinh vật sản xuất là:",["cỏ","châu chấu","ếch","rắn"],0,"Cỏ quang hợp tạo chất hữu cơ."],
  [3,1,"Vi khuẩn E. coli thuộc giới sinh vật nào?",["Khởi sinh","Nấm","Thực vật","Động vật"],0,"Vi khuẩn là sinh vật nhân sơ, thuộc giới Khởi sinh."],

  /* ---- Lịch sử ---- */
  [4,1,"Chiến thắng Điện Biên Phủ diễn ra vào năm nào?",null,["1954"],"Chiến dịch Điện Biên Phủ kết thúc ngày 7/5/1954."],
  [4,1,"Cách mạng tháng Tám của Việt Nam thành công vào năm:",null,["1945"],"Tháng 8/1945, nhân dân giành chính quyền trong cả nước."],
  [4,2,"Quang Trung (Nguyễn Huệ) đại phá quân Thanh vào năm nào?",null,["1789"],"Mùa xuân Kỉ Dậu 1789 đánh tan 29 vạn quân Thanh."],
  [4,2,"Chiến thắng Rạch Gầm – Xoài Mút của Nguyễn Huệ diễn ra năm:",null,["1785"],"Năm 1785 đánh tan quân Xiêm trên sông Tiền."],
  [4,2,"Nguyễn Ánh lên ngôi hoàng đế, lập ra triều Nguyễn vào năm:",null,["1802"],"Nguyễn Ánh lấy niên hiệu Gia Long."],
  [4,1,"Chiến tranh thế giới thứ nhất bùng nổ vào năm nào?",null,["1914"],"Từ 1914 đến 1918."],
  [4,1,"Cách mạng công nghiệp lần thứ nhất bắt đầu ở nước nào?",["Anh","Pháp","Mĩ","Đức"],0,"Thế kỉ XVIII, bắt đầu từ nước Anh với máy hơi nước."],
  [4,2,"Đảng Cộng sản Việt Nam được thành lập vào ngày nào?",["3/2/1930","2/9/1945","19/5/1941","30/4/1975"],0,"Hội nghị hợp nhất các tổ chức cộng sản đầu năm 1930."],
  [4,2,"Cô-lôm-bô tìm ra châu Mĩ vào năm nào?",null,["1492"],"Cuộc hành trình năm 1492 dưới sự bảo trợ của Tây Ban Nha."],
  [4,2,"Phong trào Văn hóa Phục hưng bắt nguồn từ quốc gia nào ở châu Âu?",["Ý","Anh","Nga","Đức"],0,"Phục hưng khởi đầu ở các thành phố Ý, thế kỉ XIV."],
  [4,1,"Chiến dịch Hồ Chí Minh toàn thắng vào ngày nào?",["30/4/1975","2/9/1945","7/5/1954","19/8/1945"],0,"Thống nhất đất nước năm 1975."],
  [4,2,"Hiệp định Giơ-ne-vơ về Đông Dương được kí kết vào năm:",null,["1954"],"Hiệp định chấm dứt chiến tranh ở Đông Dương, tháng 7/1954."],
  [4,2,"Thành Cổ Loa gắn với nhà nước nào?",["Âu Lạc (An Dương Vương)","Văn Lang","Vạn Xuân","Đại Cồ Việt"],0,"An Dương Vương xây thành Cổ Loa, kinh đô nước Âu Lạc."],
  [4,1,"Ai đọc Tuyên ngôn độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa ngày 2/9/1945?",["Hồ Chí Minh","Trường Chinh","Võ Nguyên Giáp","Phạm Văn Đồng"],0,"Tại Quảng trường Ba Đình, Hà Nội."],

  /* ---- Ngữ văn ---- */
  [5,2,"“Truyện Kiều” có bao nhiêu câu thơ lục bát (theo bản phổ biến)?",["3254","1627","2500","4000"],0,"Truyện Kiều gồm 3254 câu thơ lục bát."],
  [5,1,"“Dế Mèn phiêu lưu kí” là tác phẩm của:",["Tô Hoài","Nam Cao","Ngô Tất Tố","Kim Lân"],0,"Tô Hoài viết năm 1941."],
  [5,2,"“Truyện Lục Vân Tiên” là tác phẩm của:",["Nguyễn Đình Chiểu","Nguyễn Du","Nguyễn Khuyến","Tú Xương"],0,"Nguyễn Đình Chiểu viết bằng thể lục bát."],
  [5,2,"“Phú sông Bạch Đằng” do ai sáng tác?",["Trương Hán Siêu","Nguyễn Trãi","Lê Thánh Tông","Nguyễn Du"],0,"Trương Hán Siêu sáng tác thời Trần."],
  [5,1,"Từ “lấp lánh” thuộc loại từ nào?",["từ láy","từ ghép","từ mượn","thành ngữ"],0,"Có sự lặp lại về âm: từ láy."],
  [5,1,"“Thân em như tấm lụa đào” sử dụng biện pháp tu từ:",["so sánh","nhân hóa","điệp ngữ","nói giảm"],0,"“như” nối hai vế so sánh."],
  [5,2,"Văn bản thuyết minh có mục đích chủ yếu là:",["cung cấp tri thức khách quan về sự vật, hiện tượng","kể một câu chuyện","bày tỏ cảm xúc cá nhân","kêu gọi hành động"],0,"Thuyết minh giới thiệu, giải thích đặc điểm, cấu tạo, tác dụng…"],
  [5,1,"Thành ngữ “Uống nước nhớ nguồn” khuyên chúng ta:",["biết ơn người đi trước","tiết kiệm nước","chăm chỉ học tập","đoàn kết với bạn bè"],0,"Nhắc nhở về đạo lí biết ơn."],
  [5,2,"“Quốc âm thi tập” là tập thơ Nôm của:",["Nguyễn Trãi","Nguyễn Bỉnh Khiêm","Hồ Xuân Hương","Nguyễn Khuyến"],0,"Nguyễn Trãi là người đặt nền móng cho thơ Nôm."],
  [5,2,"Đại từ nhân xưng trong tiếng Việt là ví dụ nào?",["tôi, chúng ta","đẹp, xấu","chạy, nhảy","nhưng, và"],0,"Dùng để xưng hô hoặc thay thế người nói, người nghe."],

  /* ---- Tin học ---- */
  [6,1,"Phần mềm nào sau đây dùng để soạn thảo văn bản?",["Microsoft Word","Windows Media Player","Paint","Zalo"],0,"Word là phần mềm soạn thảo văn bản."],
  [6,1,"Phần mềm nào dùng để làm bảng tính?",["Excel","PowerPoint","Notepad","Chrome"],0,"Excel dùng cho bảng tính và tính toán."],
  [6,1,"Mạng máy tính trong phạm vi một tòa nhà, một trường học thường gọi là:",["LAN","WAN","GPS","USB"],0,"LAN: mạng cục bộ."],
  [6,1,"Ngôn ngữ nào dùng để tạo cấu trúc trang web?",["HTML","Python","SQL","C++"],0,"HTML là ngôn ngữ đánh dấu siêu văn bản."],
  [6,2,"Số nhị phân 111 có giá trị thập phân là bao nhiêu?",null,["7"],"4 + 2 + 1 = 7."],
  [6,2,"Mã ASCII của chữ cái “A” (in hoa) là bao nhiêu?",null,["65"],"A = 65, B = 66…"],
  [6,2,"1 MB (megabyte) bằng bao nhiêu KB (theo cách tính nhị phân)?",null,["1024"],"1 MB = 1024 KB."],
  [6,1,"Trong Python, kiểu dữ liệu của “Xin chào” là:",["str","int","float","bool"],0,"Chuỗi kí tự có kiểu str."],
  [6,2,"Python: danh sách range(5) tạo ra bao nhiêu số?",null,["5"],"range(5) gồm 0, 1, 2, 3, 4."],
  [6,1,"Kí hiệu nào bắt buộc có trong mọi địa chỉ email?",["@","#","$","%"],0,"Ví dụ ten@gmail.com."],

  /* ---- Kiến thức chung ---- */
  [7,1,"Thủ đô của Hàn Quốc là:",["Seoul","Busan","Incheon","Daegu"],0,"Seoul là thủ đô của Hàn Quốc."],
  [7,1,"Thủ đô của Thái Lan là:",["Bangkok","Hà Nội","Manila","Jakarta"],0,"Bangkok."],
  [7,2,"Thủ đô của Úc (Australia) là:",["Canberra","Sydney","Melbourne","Perth"],0,"Canberra, không phải Sydney."],
  [7,2,"Thủ đô của Canada là:",["Ottawa","Toronto","Vancouver","Montreal"],0,"Ottawa."],
  [7,1,"Thủ đô của Ai Cập là:",["Cairo","Alexandria","Giza","Luxor"],0,"Cairo."],
  [7,1,"Quốc gia có diện tích lớn nhất thế giới là:",["Nga","Canada","Trung Quốc","Mĩ"],0,"Liên bang Nga."],
  [7,1,"Sông Nin (Nile) chảy ở châu lục nào?",["châu Phi","châu Á","châu Âu","châu Mĩ"],0,"Sông Nin ở châu Phi."],
  [7,1,"Ngọn núi cao nhất thế giới là:",["Everest","Fansipan","Phú Sĩ","Kilimanjaro"],0,"Everest trên dãy Himalaya."],
  [7,1,"Ngày Quốc tế Phụ nữ là ngày:",["8 tháng 3","20 tháng 10","1 tháng 6","20 tháng 11"],0,"Ngày 8/3 hằng năm."],
  [7,1,"Tết Trung thu của Việt Nam vào ngày nào âm lịch?",["15 tháng 8","1 tháng 1","5 tháng 5","23 tháng 12"],0,"Rằm tháng Tám."],
  [7,1,"Đơn vị tiền tệ của Nhật Bản là:",["yên","won","nhân dân tệ","baht"],0,"Yên Nhật (JPY)."],
  [7,2,"Khí chiếm tỉ lệ lớn nhất trong không khí là:",["nitơ","oxi","cacbonic","argon"],0,"Khoảng 78% là nitơ."],
  [7,1,"Cơ quan lọc máu, tạo ra nước tiểu của cơ thể người là:",["thận","gan","tim","phổi"],0,"Thận lọc máu và thải nước tiểu."],
  [7,2,"Kí hiệu hóa học của nguyên tố vàng là gì?",null,["Au","au"],"Au từ tiếng Latin aurum."],

  /* ---- Tiếng Anh ---- */
  [8,1,"I usually ___ up at 6 a.m.",["get","gets","getting","got"],0,"Chủ ngữ I, thì hiện tại đơn: get."],
  [8,2,"This is the ___ book I have ever read.",["most interesting","more interesting","interestinger","very interesting"],0,"So sánh nhất của tính từ dài: the most + adj."],
  [8,2,"He ___ TV when I came.",["was watching","watched","is watching","watches"],0,"Hành động đang diễn ra trong quá khứ thì bị xen ngang."],
  [8,1,"Would you like ___ tea?",["some","any","many","a few"],0,"Lời mời/đề nghị dùng some."],
  [8,1,"The past tense of “go” is:",null,["went"],"go – went – gone."],
  [8,1,"My brother is ___ engineer.",["an","a","the","(không cần)"],0,"engineer bắt đầu bằng nguyên âm."],
  [8,1,"I am afraid ___ spiders.",["of","at","in","about"],0,"be afraid of."],
  [8,1,"She speaks English very ___.",["well","good","best","better"],0,"Bổ nghĩa cho động từ cần trạng từ: well."],
  [8,2,"The film was so boring ___ I left early.",["that","than","as","because"],0,"so + adj + that."],
  [8,1,"The plural of “mouse” (con chuột) is:",["mice","mouses","mices","mousies"],0,"Danh từ bất quy tắc."],
  [8,1,"She's good ___ maths.",["at","in","on","for"],0,"good at + danh từ."],
  [8,2,"Do you mind ___ the window?",["opening","open","to open","opened"],0,"mind + V-ing."],
  [8,1,"A synonym of “happy” is:",["glad","sad","angry","tired"],0,"happy ≈ glad."],
  [8,1,"Where ___ you born?",["were","was","are","did"],0,"be born ở quá khứ: were/was; chủ ngữ you → were."],
  [8,2,"You ___ smoke here. It's forbidden.",["mustn't","needn't","don't have to","may"],0,"mustn't: cấm đoán."]
 ];
 const seen=new Set(Q.map(q=>String(q[2]).trim().toLowerCase()));
 let added=0;
 N.forEach(q=>{const k=String(q[2]).trim().toLowerCase();if(seen.has(k))return;seen.add(k);Q.push(q);added++});
 const used=new Set(Q.filter(q=>q.id).map(q=>q.id));
 Q.forEach(q=>{if(q.id)return;let h=5381;for(const c of q[0]+'|'+q[2])h=((h<<5)+h+c.charCodeAt(0))>>>0;let id='U'+h.toString(36);while(used.has(id))id+='x';used.add(id);q.id=id});
 window.__packAdded2=added;
})();

/* ===== Bàn phím điện thoại: câu trả lời là số thì chỉ hiện bàn phím số của game ===== */
(function(){
 const norm=t=>String(t).replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
 let idx=null;
 const find=txt=>{if(!idx){idx=new Map();Q.forEach(q=>{if(!q[3]&&Array.isArray(q[4]))idx.set(norm(q[2]),q)})}return idx.get(norm(txt))};
 const coarse=()=>matchMedia('(pointer:coarse)').matches;
 const NUM=/^[−+-]?\s*\d+([.,]\d+)?(\s*\/\s*\d+)?$/;
 const st=document.createElement('style');
 st.textContent=`.numpad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0;max-width:360px}
 .numpad button{margin:0!important;min-height:54px!important;font-size:1.5rem;font-weight:700;border-radius:14px;background:var(--tb);color:var(--ink);border:1px solid var(--ln);touch-action:manipulation;user-select:none}
 .numpad button:active{transform:scale(.95);background:var(--ac);color:var(--ac-ink,var(--bg))}
 .numpad .ex{background:color-mix(in srgb,var(--tb) 70%,var(--ac))}`;
 document.head.appendChild(st);
 function setup(inp){
  if(inp.dataset.kb)return;inp.dataset.kb=1;
  inp.setAttribute('autocapitalize','none');inp.setAttribute('autocorrect','off');inp.setAttribute('spellcheck','false');inp.setAttribute('enterkeyhint','done');
  const qEl=document.querySelector('#app .q'),q=qEl&&find(qEl.textContent);
  if(!q)return;
  const ans=q[4].map(a=>String(a).trim());
  if(!ans.some(a=>NUM.test(a)))return;
  const numeric=ans.filter(a=>NUM.test(a));
  const neg=numeric.some(a=>/^[−-]/.test(a)),frac=numeric.some(a=>a.includes('/')),dec=numeric.find(a=>!a.includes('/')&&/[.,]/.test(a));
  inp.setAttribute('inputmode',coarse()?'none':(dec?'decimal':'numeric'));
  if(!coarse())return;
  const pad0=document.getElementById(inp.id+'-pad');if(pad0)pad0.remove(); /* bỏ hàng kí hiệu toán dư thừa */
  const keys=['1','2','3','4','5','6','7','8','9'];
  const ex=[];if(neg)ex.push('−');if(dec)ex.push(dec.includes(',')?',':'.');if(frac)ex.push('/');
  const pad=document.createElement('div');pad.className='numpad';pad.id=inp.id+'-numpad';
  const add=(t,cls,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(cls)b.className=cls;b.onpointerdown=e=>e.preventDefault();b.onclick=fn;pad.appendChild(b)};
  const put=ch=>{const a=inp.selectionStart==null?inp.value.length:inp.selectionStart,z=inp.selectionEnd==null?a:inp.selectionEnd;inp.value=inp.value.slice(0,a)+ch+inp.value.slice(z);try{inp.setSelectionRange(a+ch.length,a+ch.length)}catch(e){}inp.dispatchEvent(new Event('input',{bubbles:true}))};
  const back=()=>{const a=inp.selectionStart==null?inp.value.length:inp.selectionStart,z=inp.selectionEnd==null?a:inp.selectionEnd;if(a!==z){inp.value=inp.value.slice(0,a)+inp.value.slice(z);try{inp.setSelectionRange(a,a)}catch(e){}}else if(a>0){inp.value=inp.value.slice(0,a-1)+inp.value.slice(a);try{inp.setSelectionRange(a-1,a-1)}catch(e){}}};
  keys.forEach(k=>add(k,'',()=>put(k)));
  /* hàng cuối: kí hiệu cần thiết (nếu có) – 0 – xóa */
  const left=ex[0];
  if(left)add(left,'ex',()=>put(left==='−'?'-':left));else add('','',()=>{}),pad.lastChild.style.visibility='hidden';
  add('0','',()=>put('0'));add('⌫','ex',back);
  if(ex.length>1){ex.slice(1).forEach(k=>add(k,'ex',()=>put(k==='−'?'-':k)))}
  inp.parentNode.insertBefore(pad,inp.nextSibling);
 }
 const app=document.getElementById('app');
 const scan=()=>{app.querySelectorAll('input#fi,input#panswer,input#taf').forEach(setup)};
 if(app)new MutationObserver(scan).observe(app,{childList:true,subtree:true});
 scan();
})();

/* ===== 💬 Chat (toàn server + trong phòng), thông báo người vào/ra, báo phòng đang trong trận ===== */
(function(){
 const LS='dtnt-chat-off';
 const st=document.createElement('style');
 st.textContent=`
 #chat-fab{position:fixed;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9000;width:50px;height:50px;border-radius:50%;padding:0;font-size:22px;background:var(--ac);color:var(--ac-ink,var(--bg));border:2px solid color-mix(in srgb,var(--ac) 60%,#000);box-shadow:0 6px 18px #0004;cursor:pointer}
 #chat-fab .bd{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#e5484d;color:#fff;font-size:12px;font-weight:700;display:none;align-items:center;justify-content:center;padding:0 5px}
 #chat-fab.has .bd{display:flex}
 body:has(#app .o) #chat-fab:not(.open),body:has(.numpad) #chat-fab:not(.open){display:none}
 #chat-panel{position:fixed;right:8px;left:8px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:9001;max-width:420px;margin-left:auto;display:none;flex-direction:column;height:min(60vh,460px);background:var(--pn);color:var(--ink);border:1px solid var(--ln);border-radius:16px;box-shadow:0 12px 36px #0006;overflow:hidden}
 #chat-panel.open{display:flex}
 #chat-panel .ch{display:flex;align-items:center;gap:6px;padding:8px;border-bottom:1px solid var(--ln);background:var(--tb)}
 #chat-panel .ch button{margin:0;min-height:36px;padding:6px 12px;border-radius:999px;background:var(--pn);color:var(--ink);border:1px solid var(--ln);font-size:.9rem}
 #chat-panel .ch button.on{background:var(--ac);color:var(--ac-ink,var(--bg));border-color:var(--ac);font-weight:700}
 #chat-panel .ch .x{margin-left:auto}
 #chat-list{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch}
 #chat-list .m{max-width:86%;padding:6px 10px;border-radius:12px;background:var(--tb);color:var(--ink);word-break:break-word;font-size:.95rem}
 #chat-list .m.me{align-self:flex-end;background:var(--ac);color:var(--ac-ink,var(--bg))}
 #chat-list .m small{display:block;opacity:.85;font-size:12px;margin-bottom:1px;color:inherit!important}
 #chat-list .sys{align-self:center;font-size:12px;opacity:.75;text-align:center}
 #chat-form{display:flex;gap:6px;padding:8px;border-top:1px solid var(--ln)}
 #chat-form input{flex:1;min-width:0;font-size:16px;padding:8px 10px;border-radius:10px;border:1px solid var(--ln);background:var(--bg);color:var(--ink)}
 #chat-form button{margin:0;min-height:40px;padding:0 14px}
 #chat-toast{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);z-index:9500;max-width:90vw;padding:8px 14px;border-radius:999px;background:#12162af0;color:#fff;font-size:.9rem;box-shadow:0 6px 18px #0005;pointer-events:none;animation:chToast 3.4s ease forwards}
 @keyframes chToast{0%{opacity:0;transform:translate(-50%,-10px)}8%,86%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
 .live-note{margin:8px 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#f0a020 22%,var(--pn));border:1px solid #f0a020;color:var(--ink)}
 /* đang trong trận: ẩn nút rời để không bấm nhầm */
 body.in-match #app [onclick^="partyLeave"],body:has(#pwait) #app [onclick^="partyLeave"]{display:none!important}
 `;
 document.head.appendChild(st);

 const off=()=>{try{return localStorage.getItem(LS)==='1'}catch(e){return false}};
 const M={g:[],r:[]},unread={g:0,r:0};let tab='g',open=false,last=0;
 const fab=document.createElement('button');fab.id='chat-fab';fab.type='button';fab.setAttribute('aria-label','Chat');fab.innerHTML='💬<span class=bd></span>';
 const panel=document.createElement('div');panel.id='chat-panel';
 panel.innerHTML='<div class=ch><button type=button data-t=g>🌐 Toàn server</button><button type=button data-t=r>👥 Phòng</button><button type=button class=x aria-label="Đóng">✕</button></div><div id=chat-list></div><form id=chat-form autocomplete=off><input maxlength=200 placeholder="Nhắn tin…" enterkeyhint=send><button class=b type=submit>Gửi</button></form>';
 document.body.append(fab,panel);
 const list=panel.querySelector('#chat-list'),inp=panel.querySelector('input');
 const O=()=>typeof ON!=='undefined'?ON:null;
 const roomOf=t=>t==='g'?(O()&&O().room):(typeof PARTY!=='undefined'&&PARTY&&PARTY.room);
 const inRoom=()=>!!(typeof PARTY!=='undefined'&&PARTY&&PARTY.room);

 function sys(t,text){M[t].push({sys:1,t:text});if(M[t].length>60)M[t].shift();if(open&&tab===t)draw()}
 function badge(){const n=unread.g+unread.r;fab.classList.toggle('has',n>0&&!open);fab.querySelector('.bd').textContent=n>9?'9+':n}
 function draw(){
  panel.querySelectorAll('.ch [data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===tab);b.disabled=b.dataset.t==='r'&&!inRoom()});
  list.textContent='';
  const arr=M[tab];
  if(!arr.length){const e=document.createElement('div');e.className='sys';e.textContent=tab==='g'?'Chưa có tin nhắn. Hãy chào mọi người trong server!':(inRoom()?'Chưa có tin nhắn trong phòng.':'Hãy vào một phòng để nhắn tin riêng với phòng đó.');list.appendChild(e)}
  arr.forEach(m=>{
   const d=document.createElement('div');
   if(m.sys){d.className='sys';d.textContent=m.t}
   else{d.className='m'+(m.me?' me':'');const s=document.createElement('small');s.textContent=(m.av?m.av+' ':'')+m.n;d.appendChild(s);d.appendChild(document.createTextNode(m.t))}
   list.appendChild(d);
  });
  list.scrollTop=list.scrollHeight;
  inp.disabled=tab==='r'&&!inRoom();
 }
 function incoming(t,m){
  const d=m&&m.data;if(!d||typeof d!=='object'||typeof d.t!=='string')return;
  M[t].push({me:!!m.isMe,n:String(d.n||'Người chơi').slice(0,24),av:String(d.av||'').slice(0,8),t:d.t.slice(0,200)});
  if(M[t].length>60)M[t].shift();
  if(open&&tab===t)draw();else if(!m.isMe&&!off()){unread[t]++;badge()}
 }
 function setOpen(v){open=v;panel.classList.toggle('open',v);fab.classList.toggle('open',v);if(v){unread[tab]=0;draw();setTimeout(()=>{try{inp.focus()}catch(e){}},50)}badge()}
 fab.onclick=()=>setOpen(!open);
 panel.querySelector('.x').onclick=()=>setOpen(false);
 panel.querySelectorAll('.ch [data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;unread[tab]=0;draw();badge()});
 panel.querySelector('#chat-form').onsubmit=e=>{
  e.preventDefault();const text=inp.value.trim(),now=Date.now();if(!text)return;
  if(now-last<900){toast('Bạn nhắn hơi nhanh, chờ một chút nhé');return}
  const r=roomOf(tab);if(!r){sys(tab,'Chưa kết nối được, thử lại sau.');return}
  last=now;inp.value='';
  r.emit('chat',{t:text,n:(S.nm||'Người chơi'),av:(S.av||'🧙')}).catch(()=>sys(tab,'Tin nhắn chưa gửi được.'));
 };
 function toast(text){const o=document.getElementById('chat-toast');if(o)o.remove();const t=document.createElement('div');t.id='chat-toast';t.textContent=text;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)}

 /* gắn lắng nghe cho phòng hiện tại (phòng mới thì gắn lại) */
 let gR=null,rR=null,known=null,liveSent=null;
 const nickOf=p=>(p&&p.presence&&p.presence.partyNick)||'Người chơi';
 function sync(){
  fab.style.display=off()||!(O()&&O().ready)?'none':'';
  if(O()&&O().room&&O().room!==gR){gR=O().room;gR.on('chat',m=>incoming('g',m))}
  const P=typeof PARTY!=='undefined'?PARTY:null;
  if(P&&P.room&&P.room!==rR){rR=P.room;known=null;liveSent=null;M.r.length=0;rR.on('chat',m=>incoming('r',m));sys('r','Bạn đã vào phòng '+(P.code||''))}
  if(!P||!P.room){if(rR){rR=null;known=null;M.r.length=0;if(tab==='r'){tab='g'}draw()}document.body.classList.remove('in-match');ensureNote();return}
  const live=(P.state==='play'||P.state==='pvp')?1:0;
  document.body.classList.toggle('in-match',!!live);
  if(liveSent!==live){liveSent=live;try{P.room.presence({partyLive:live}).catch(()=>{})}catch(e){}}
  /* ai vào / ra phòng */
  let mem=[];try{mem=partyMembers()}catch(e){}
  const ids=new Set(mem.map(p=>p.peer));
  if(known){
   mem.forEach(p=>{if(!known.has(p.peer)&&!p.isMe){const t=nickOf(p)+' vừa vào phòng'+(live?' · sẽ chơi ở trận sau':'');toast('👋 '+t);sys('r',t)}});
   known.forEach((n,id)=>{if(!ids.has(id)){const t=n+' đã rời phòng';toast('🚪 '+t);sys('r',t)}});
  }
  known=new Map(mem.map(p=>[p.peer,nickOf(p)]));
  ensureNote();
 }
 /* người mới vào khi phòng đang trong trận: báo rõ ở phòng chờ */
 function ensureNote(){
  const P=typeof PARTY!=='undefined'?PARTY:null;let busy=false;
  if(P&&P.room&&P.state==='lobby'){try{busy=partyMembers().some(p=>!p.isMe&&p.presence&&p.presence.partyLive===1)}catch(e){}}
  const ex=document.getElementById('live-note');
  if(!busy){if(ex)ex.remove();return}
  if(ex)return;
  const c=document.querySelector('#app .c');
  if(c)c.insertAdjacentHTML('afterbegin','<div id=live-note class=live-note>⏳ <b>Phòng đang trong trận.</b> Bạn sẽ chơi ở trận sau, trong lúc chờ có thể nhắn tin ở khung 💬.</div>');
 }
 const appEl=document.getElementById('app');
 if(appEl)new MutationObserver(()=>ensureNote()).observe(appEl,{childList:true});
 setInterval(()=>{try{sync()}catch(e){}},1000);sync();

 /* không bấm nhầm rời trận */
 if(typeof partyLeave==='function'){
  const pl=partyLeave;
  partyLeave=function(silent){
   if(typeof PARTY!=='undefined'&&PARTY&&(PARTY.state==='play'||PARTY.state==='pvp')&&!silent&&!confirm('Rời trận giữa chừng? Bạn sẽ bị tính là bỏ cuộc.'))return;
   return pl(silent);
  };
 }
 /* bật/tắt khung chat trong tab Giao diện */
 const ui=window.uiScr;
 if(ui)window.uiScr=uiScr=function(){
  ui();const r=document.getElementById('ui2-reset');if(!r)return;
  r.parentElement.insertAdjacentHTML('beforebegin','<h3>Khung chat</h3><div class=row2><button class="chip'+(off()?'':' on')+'" data-chat="1">Bật</button><button class="chip'+(off()?' on':'')+'" data-chat="0">Tắt</button></div>');
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-chat]');if(!b)return;
  try{localStorage.setItem(LS,b.dataset.chat==='0'?'1':'0')}catch(x){}
  b.parentElement.querySelectorAll('[data-chat]').forEach(x=>x.classList.toggle('on',x===b));
  if(off())setOpen(false);sync();
 });
})();

/* ===== Điều hướng nhớ lịch sử, ô khóa rõ ràng, ảnh đại diện trong phòng online ===== */
(function(){
 const st=document.createElement('style');
 st.textContent=`
 /* ô chưa mở trông khác hẳn ô đã mở: xám, viền đứt, có ổ khóa */
 body #app .b:disabled,body #app button.b[disabled]{background:transparent;color:var(--mu);border:2px dashed var(--ln);box-shadow:none;opacity:.85;filter:grayscale(1);cursor:not-allowed}
 body #app .rw .b:disabled::before{content:"🔒 ";position:static;background:none;width:auto;height:auto;transform:none;animation:none}
 body #app .rw .b.dn:not(:disabled)::after,body #app .rw .b.dn:disabled::after{content:" ✓"}
 body #app .c.lk{border-style:dashed;background-image:repeating-linear-gradient(135deg,transparent 0 10px,rgba(128,128,128,.07) 10px 20px)}
 body #app .c.lk>b::after{content:" 🔒"}
 .row2{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
 .chip{white-space:nowrap;display:inline-flex;align-items:center;gap:4px}
 .lobby-slot .ls-av img,.result-avatar img{width:100%;height:100%;border-radius:50%;object-fit:cover}
 .ls-av.ph,.result-avatar.ph{overflow:hidden;padding:0}
 `;
 document.head.appendChild(st);

 /* ---- ghi nhớ màn hình trước để nút Quay lại về đúng chỗ ---- */
 const VIEW=/^(home|map|char|shop|towerScr|endSel|partyMenu|lbScr|lookScr|deepScr|taScr|notebookScr|statsScr|streakScr|uiScr|cardsScr|smith|eqp|tree|craftScr|matsScr|bpSc|bpScr|dailyScr|bestScr|profSel)\(/;
 const NAV={stack:[],cur:'home()'};window.__NAV=NAV;
 const sig=()=>{const h=document.querySelector('#app h1,#app h2'),c=document.querySelector('#app .c');return (h?h.textContent:'')+'|'+(c?c.className.replace(/fx-in|ui-screen-enter/g,''):'')+'|'+document.querySelectorAll('#app .c').length};
 function goBack(){
  while(NAV.stack.length){
   const to=NAV.stack.pop();
   if(to===NAV.cur)continue;
   NAV.cur=to;try{(0,eval)(to)}catch(e){home()}return true;
  }
  return false;
 }
 document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('#app [onclick],#world-sidebar [onclick],#world-sidebar [data-go]');if(!el)return;
  const ex=(el.getAttribute('onclick')||(el.dataset.go?el.dataset.go+'()':'')).split(';')[0].trim();if(!ex)return;
  const back=el.classList.contains('l')||/^\s*←/.test(el.textContent||'');
  if(back&&NAV.stack.length&&!/^home\(/.test(ex)||back&&NAV.stack.length&&NAV.cur!=='home()'){
   e.stopImmediatePropagation();e.preventDefault();
   if(goBack())return;
  }
  const before=sig(),prev=NAV.cur;
  setTimeout(()=>{
   if(sig()===before)return;
   if(/^home\(/.test(ex)){NAV.stack=[];NAV.cur='home()';return}
   if(VIEW.test(ex)){
    if(!back&&prev&&prev!==ex&&VIEW.test(prev)){NAV.stack.push(prev);if(NAV.stack.length>25)NAV.stack.shift();try{history.pushState({nav:1},'')}catch(x){}}
    NAV.cur=ex;
   }else NAV.cur=null; /* vào trận đấu hay màn không quay lại được */
  },120);
 },true);
 addEventListener('popstate',()=>{if(!goBack()&&NAV.cur&&NAV.cur!=='home()'){NAV.cur='home()';home()}});
 try{history.replaceState({nav:1},'')}catch(e){}

 /* ---- ảnh đại diện tự up lên trong phòng online ---- */
 const okImg=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(s)&&s.length<30000;
 const imgTag=(src,px)=>'<img src="'+src+'" alt="" style="width:'+px+'px;height:'+px+'px;border-radius:50%;object-fit:cover;vertical-align:middle">';
 window.__avOf=p=>{const im=p&&p.presence&&p.presence.avImg;return okImg(im)?im:''};
 const enter=partyEnter;
 partyEnter=async function(c,h){
  await enter(c,h);const P=PARTY;if(!P||P.avSent)return;P.avSent=1;
  try{const t=await mmAvatarThumb();if(t&&okImg(t))P.room.presence({avImg:t}).catch(()=>{})}catch(e){}
 };
 const nick=p=>String((p.presence&&p.presence.partyNick)||'');
 function avatarize(){
  if(typeof PARTY==='undefined'||!PARTY||!PARTY.room)return;
  let mem=[];try{mem=partyMembers()}catch(e){return}
  const by=new Map();mem.forEach(p=>{const im=window.__avOf(p);if(im)by.set(nick(p),im)});
  if(!by.size)return;
  document.querySelectorAll('#app .lobby-slot').forEach(sl=>{const a=sl.querySelector('.ls-av:not([data-av])'),n=sl.querySelector('b');if(!a||!n)return;a.dataset.av=1;const im=by.get(n.textContent.trim());if(im){a.innerHTML=imgTag(im,46);a.classList.add('ph')}});
  document.querySelectorAll('#app .result-card').forEach(rc=>{const a=rc.querySelector('.result-avatar:not([data-av])'),n=rc.querySelector('b');if(!a||!n)return;a.dataset.av=1;const im=by.get(n.textContent.trim());if(im){a.innerHTML=imgTag(im,54);a.classList.add('ph')}});
  document.querySelectorAll('#app .row > b:not([data-av])').forEach(b=>{const m=b.textContent.match(/^(\d+\. )(\S+) (.+?) · /);if(!m)return;b.dataset.av=1;const im=by.get(m[3].trim());if(im)b.innerHTML=m[1]+imgTag(im,22)+' '+b.innerHTML.slice(m[1].length+m[2].length+1)});
  document.querySelectorAll('#app .arena-mini span:not([data-av])').forEach(sp=>{sp.dataset.av=1;const m=sp.textContent.match(/^(\S+) (.+?) · /);if(!m)return;const im=by.get(m[2].trim());if(im)sp.innerHTML=imgTag(im,18)+sp.innerHTML.slice(m[1].length)});
 }
 const appE=document.getElementById('app');
 if(appE)new MutationObserver(()=>avatarize()).observe(appE,{childList:true,subtree:true});
 setInterval(avatarize,1200);
})();

/* ===== Vật liệu nhiều loại, chế tạo theo công thức cố định, thêm thẻ bài ===== */
(function(){
 /* --- vật liệu: đá thô là S.ore sẵn có, các loại còn lại lưu trong S.mat --- */
 const MATS=[['stone','Đá thô','⛏️','Rơi ở mọi nơi'],['cu','Đồng','🟤','Rơi ở khu vực 1–4, nhiều ở Toán, Lí'],['fe','Sắt','⚙️','Rơi từ khu vực 3 trở đi'],['ag','Bạc','⚪','Rơi từ khu vực 5, Boss và Endless cao'],['ru','Hồng ngọc','🔴','Khu vực 7–9, Vực sâu, Boss'],['di','Kim cương','💎','Hiếm: Đỉnh cao, Boss khu vực 8–9, Endless rất cao']];
 const ensure=()=>{S.mat=S.mat&&typeof S.mat==='object'?S.mat:{};MATS.slice(1).forEach(m=>{if(typeof S.mat[m[0]]!=='number')S.mat[m[0]]=0});S.core=S.core||0};
 const get=k=>{ensure();return k==='stone'?S.ore||0:k==='core'?S.core||0:S.mat[k]||0};
 const add=(k,n)=>{ensure();if(k==='stone')S.ore=(S.ore||0)+n;else if(k==='core')S.core=(S.core||0)+n;else S.mat[k]+=n};
 const fx=fix;fix=function(){fx();ensure()};
 const ri2=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
 const roll=(k,min,max,p)=>Math.random()<(p==null?1:p)?{[k]:ri2(min,max)}:{};
 const merge=(...o)=>o.reduce((a,x)=>{for(const k in x)a[k]=(a[k]||0)+x[k];return a},{});
 const txt=o=>Object.keys(o).filter(k=>o[k]>0).map(k=>{const m=MATS.find(x=>x[0]===k);return o[k]+' '+(m?m[2]:'🧿')}).join(' · ');

 function dropAdv(reg,stg,tier){
  let o={};
  if(reg<=1)o=merge(roll('cu',2,4),roll('fe',1,1,.3));
  else if(reg<=3)o=merge(roll('cu',1,2),roll('fe',1,3),roll('ag',1,1,.25));
  else if(reg<=5)o=merge(roll('fe',1,2),roll('ag',1,2),roll('ru',1,1,.2));
  else o=merge(roll('ag',1,3),roll('ru',1,2,.5),roll('di',1,1,.1));
  if(stg===3){for(const k in o)o[k]*=2;if(reg>=3)o=merge(o,roll('ru',1,1,.5));if(reg>=6)o=merge(o,roll('di',1,1,.35))}
  if(tier===1)o=merge(o,roll('ru',1,2),roll('di',1,1,.3));
  if(tier===2)o=merge(o,roll('ru',2,3),roll('di',1,2));
  return o;
 }
 function dropEndless(w){
  w=w||0;return merge(roll('cu',Math.floor(w/4),Math.floor(w/3),w>=3?1:0),roll('fe',Math.floor(w/8),Math.floor(w/6),w>=6?1:0),roll('ag',Math.floor(w/12),Math.floor(w/10),w>=10?1:0),roll('ru',Math.floor(w/25),Math.floor(w/20),w>=20?1:0),roll('di',Math.floor(w/45),Math.floor(w/40),w>=40?1:0));
 }
 const _end=end;end=function(w,why){
  const snap=B?{mode:B.mode,reg:B.reg,stg:B.stg,hard:B.hard,w:B.w,tower:B.tower,fl:B.fl}:null;
  _end(w,why);
  if(!snap)return;
  let o=null;
  if(snap.mode==='a'&&w)o=dropAdv(snap.reg,snap.stg,snap.hard||0);
  else if(snap.mode==='e')o=dropEndless(snap.tower?Math.round((snap.fl||0)*1.6):(snap.w||1)-1);
  if(!o)return;
  const dropped={};for(const k in o)if(o[k]>0){add(k,o[k]);dropped[k]=o[k]}
  if(!Object.keys(dropped).length)return;
  try{save()}catch(e){}
  const p=app.querySelector('.c p');if(p)p.insertAdjacentHTML('beforeend','<br>⛏️ Vật liệu nhận được: <b>'+txt(dropped)+'</b>');
 };
 const _dis=dis;dis=function(id){const it=fi(id);const r=it&&!it.l?it.r:-1;_dis(id);if(r>=2)add('ag',r-1);if(r>=3)add('ru',r-2);if(r>=4)add('di',r-3);if(r>=2)save()};

 /* --- công thức cố định (chỉ số có khoảng ngẫu nhiên) --- */
 const REC=[
  ['w1','w','Kiếm đồng',0,[8,10],1,{gold:60,stone:3,cu:5}],
  ['w2','w','Kiếm sắt',1,[14,17],5,{gold:140,stone:5,cu:4,fe:6}],
  ['w3','w','Kiếm bạc',2,[24,29],10,{gold:320,fe:6,ag:6}],
  ['w4','w','Trượng hồng ngọc',3,[40,48],18,{gold:700,ag:6,ru:5,core:1}],
  ['w5','w','Kiếm kim cương',4,[65,76],28,{gold:1600,ru:6,di:4,core:3}],
  ['w6','w','Thần kiếm tri thức',5,[105,125],40,{gold:4000,ru:10,di:10,core:8}],
  ['a1','a','Giáp đồng',0,[7,9],1,{gold:60,stone:3,cu:6}],
  ['a2','a','Giáp sắt',1,[12,15],5,{gold:140,stone:5,cu:3,fe:7}],
  ['a3','a','Khiên bạc',2,[21,26],10,{gold:320,fe:6,ag:6}],
  ['a4','a','Giáp hồng ngọc',3,[36,43],18,{gold:700,ag:6,ru:5,core:1}],
  ['a5','a','Giáp kim cương',4,[58,68],28,{gold:1600,ru:6,di:4,core:3}],
  ['a6','a','Chiến giáp thần thoại',5,[95,112],40,{gold:4000,ru:10,di:10,core:8}]
 ];
 const have=(k)=>k==='gold'?S.gold:get(k);
 const nameM=k=>k==='gold'?'🪙 vàng':k==='core'?'🧿 lõi quái vật':(MATS.find(m=>m[0]===k)||[,k,''])[2]+' '+(MATS.find(m=>m[0]===k)||[,k])[1].toLowerCase();
 let CM2='',CT='w';
 function matsBar(){return '<div class=row2 style="margin:6px 0">'+MATS.map(m=>'<span class=chip title="'+m[3]+'">'+m[2]+' '+m[1]+': <b>'+get(m[0])+'</b></span>').join('')+'<span class=chip title="Boss rơi, dùng để nâng cấp từ +5">🧿 Lõi: <b>'+get('core')+'</b></span></div>'}
 window.craftScr=function(t){
  if(t==='w'||t==='a')CT=t;ensure();
  const list=REC.filter(r=>r[1]===CT);
  app.innerHTML=H()+'<button class=l onclick=char()>← Nhân vật</button><div class=c><h2>📜 Chế tạo theo công thức</h2><p class=mu>Mỗi món có công thức cố định về nguyên liệu. Chỉ số của món chế ra được tung ngẫu nhiên trong khoảng cho phép.</p>'+matsBar()+'<div class=row2><button class="chip'+(CT==='w'?' on':'')+'" onclick="craftScr(\'w\')">⚔️ Vũ khí</button><button class="chip'+(CT==='a'?' on':'')+'" onclick="craftScr(\'a\')">🛡️ Giáp</button></div><p>'+CM2+'</p></div>'+
  list.map(r=>{const c=r[6],okLv=S.lv>=r[5],miss=Object.keys(c).filter(k=>have(k)<c[k]),can=okLv&&!miss.length;
   return '<div class=c><div class=row><span><b style="color:'+RR[r[3]][1]+'">'+r[2]+'</b> <small>'+RR[r[3]][0]+' · '+(CT==='w'?'ATK':'DEF')+' '+r[4][0]+'–'+r[4][1]+'</small></span><small>'+(okLv?'Lv '+r[5]+' ✓':'Cần Lv '+r[5])+'</small></div><div class=row2>'+Object.keys(c).map(k=>'<span class=chip style="'+(have(k)>=c[k]?'':'border-color:#e0524d;color:#e0524d')+'">'+nameM(k)+' '+have(k)+'/'+c[k]+'</span>').join('')+'</div><p><button class=b '+(can?'':'disabled')+' onclick="craftDo(\''+r[0]+'\')">'+(can?'Chế tạo':okLv?'Thiếu nguyên liệu':'Chưa đủ cấp')+'</button></p></div>';
  }).join('')+'<div class=c><button onclick=eqp()>🧰 Xem trang bị &amp; kho đồ</button> <button onclick=smith()>🔨 Lò rèn nâng cấp</button><details><summary>Nguyên liệu lấy ở đâu?</summary>'+MATS.map(m=>'<p>'+m[2]+' <b>'+m[1]+'</b>: '+m[3]+'</p>').join('')+'<p>🧿 <b>Lõi quái vật</b>: Boss rơi, dùng để nâng cấp trang bị từ +5.</p></details></div>';
 };
 window.craftDo=function(id){
  const r=REC.find(x=>x[0]===id);if(!r)return;ensure();
  const c=r[6];if(S.lv<r[5]||Object.keys(c).some(k=>have(k)<c[k]))return;
  Object.keys(c).forEach(k=>{if(k==='gold')S.gold-=c[k];else add(k,-c[k])});
  const v=ri2(r[4][0],r[4][1]),pct=Math.round(100*(v-r[4][0])/Math.max(1,r[4][1]-r[4][0]));
  const it={n:r[2],r:r[3],v,k:r[1],i:Date.now()+ri2(0,9999),l:0,f:1};
  let msg;
  if(!S.g[r[1]]){S.g[r[1]]=it;msg='Đã chế tạo và mặc <b style="color:'+RR[r[3]][1]+'">'+it.n+'</b> (+'+v+', độ hoàn hảo '+pct+'%).'}
  else{S.inv.push(it);msg='Đã chế tạo <b style="color:'+RR[r[3]][1]+'">'+it.n+'</b> (+'+v+', độ hoàn hảo '+pct+'%) và cất vào kho. Mở Trang bị để so sánh rồi mặc.'}
  CM2=msg;save();craftScr();
 };
 /* thay cách rèn ngẫu nhiên cũ bằng chế tạo theo công thức */
 forge=function(){craftScr()};
 const ch=window.char;
 window.char=char=function(){
  ch.apply(this,arguments);
  app.querySelectorAll('[onclick^="forge("]').forEach(b=>b.remove());
  const eb=app.querySelector('[onclick="eqp()"]');if(eb&&!app.querySelector('[onclick="cardsScr()"]'))eb.insertAdjacentHTML('afterend','<button onclick="cardsScr()">🎴 Thẻ bài</button>');
  const hs=[...app.querySelectorAll('h2')].find(h=>/Trang bị và rèn đồ/.test(h.textContent));
  if(hs&&!app.querySelector('[onclick="craftScr()"]')){
   hs.insertAdjacentHTML('afterend','<p><button class=b onclick="craftScr()">📜 Chế tạo theo công thức</button></p>'+matsBar());
   const note=[...hs.parentElement.querySelectorAll('p.mu')].find(p=>/rèn cho trang bị ngẫu nhiên|ngẫu nhiên/.test(p.textContent));if(note)note.textContent='Chế tạo theo công thức cố định, chỉ số tung ngẫu nhiên trong một khoảng. Nâng cấp và phân giải ở Lò rèn.';
  }
 };
 /* thêm vật liệu vào Lò rèn */
 const sm=smith;smith=function(){sm();const c=app.querySelector('.c');if(c)c.insertAdjacentHTML('afterend','<div class=c><h3>Vật liệu hiện có</h3>'+matsBar()+'<button class=b onclick=craftScr()>📜 Chế tạo theo công thức</button></div>')};

 /* --- thẻ bài mới --- */
 const NEW=[
  ['c7','Tập trung cao độ',0,'book','+8% sát thương, nhận ít hơn 6%',(b,s)=>{b.bA=(b.bA||0)+.08*s;b.bD=Math.min(.6,(b.bD||0)+.06*s)}],
  ['c8','Nhịp thở sâu',0,'drop','Hồi 3% HP mỗi quái hạ, lá chắn 6% HP khi vào phòng',(b,s)=>{b.cH=(b.cH||0)+.03*s;b.cS=(b.cS||0)+.06*s}],
  ['c9','Mắt đại bàng',0,'star','+16% vàng và EXP, +4% sát thương',(b,s)=>{b.rw*=1+.16*s;b.bA=(b.bA||0)+.04*s}],
  ['r4','Bão tri thức',1,'wave','+26% sát thương',(b,s)=>{b.bA=(b.bA||0)+.26*s}],
  ['r5','Túi vàng',1,'coin','+35% vàng và EXP, +6% sát thương',(b,s)=>{b.rw*=1+.35*s;b.bA=(b.bA||0)+.06*s}],
  ['r6','Pháo đài',1,'rock','Nhận ít hơn 18% sát thương, lá chắn 10% HP khi vào phòng',(b,s)=>{b.bD=Math.min(.6,(b.bD||0)+.18*s);b.cS=(b.cS||0)+.10*s}],
  ['r7','Suối nguồn',1,'drop','Hồi 8% HP sau mỗi quái bị hạ',(b,s)=>{b.cH=(b.cH||0)+.08*s}],
  ['r8','Chiến thần',1,'dagger','+18% sát thương, +1 năng lượng khi vào mỗi phòng',(b,s)=>{b.bA=(b.bA||0)+.18*s;b.cE=(b.cE||0)+1}],
  ['e3','Vương miện học giả',2,'star','+22% sát thương, nhận ít hơn 14%, +30% vàng và EXP',(b,s)=>{b.bA=(b.bA||0)+.22*s;b.bD=Math.min(.6,(b.bD||0)+.14*s);b.rw*=1+.30*s}],
  ['e4','Hộ vệ vĩnh cửu',2,'shield','Lá chắn 25% HP khi vào phòng, nhận ít hơn 20%, giữ combo lần sai đầu',(b,s)=>{b.cS=(b.cS||0)+.25*s;b.bD=Math.min(.6,(b.bD||0)+.20*s);b.cK=1}],
  ['e5','Phượng hoàng',2,'flame','+16% sát thương, hồi 7% HP mỗi quái hạ, +1 năng lượng',(b,s)=>{b.bA=(b.bA||0)+.16*s;b.cH=(b.cH||0)+.07*s;b.cE=(b.cE||0)+1}]
 ];
 NEW.forEach(c=>{if(!CM.has(c[0])){CD.push(c);CM.set(c[0],c)}});
 window.__newCards=NEW.length;
})();

/* ===== Gói câu hỏi bổ sung 3 (không có Toán) ===== */
(function(){
 const N=[
  /* Vật lí */
  [1,1,"Đơn vị của cường độ dòng điện trong hệ SI là:",["ampe (A)","vôn (V)","ôm (Ω)","oát (W)"],0,"Cường độ dòng điện đo bằng ampe."],
  [1,1,"Đơn vị của điện trở là:",["ôm (Ω)","ampe (A)","vôn (V)","jun (J)"],0,"Điện trở đo bằng ôm."],
  [1,2,"Theo định luật Ôm cho đoạn mạch, cường độ dòng điện được tính bằng:",["I = U/R","I = U·R","I = R/U","I = U + R"],0,"Cường độ dòng điện tỉ lệ thuận với hiệu điện thế và tỉ lệ nghịch với điện trở."],
  [1,1,"Nước sôi ở nhiệt độ bao nhiêu độ C ở áp suất khí quyển chuẩn?",null,["100"],"Nước sôi ở 100 °C."],
  [1,1,"Âm thanh KHÔNG truyền được trong môi trường nào?",["chân không","không khí","nước","thép"],0,"Âm thanh cần môi trường vật chất để truyền."],
  [1,2,"Ảnh của vật qua gương phẳng là:",["ảnh ảo, bằng vật","ảnh thật, nhỏ hơn vật","ảnh ảo, lớn hơn vật","ảnh thật, bằng vật"],0,"Gương phẳng cho ảnh ảo, cùng kích thước với vật."],
  [1,2,"Vật rơi tự do là vật chuyển động chỉ chịu tác dụng của:",["trọng lực","lực ma sát","lực đẩy Ác-si-mét","lực căng dây"],0,"Bỏ qua sức cản không khí."],
  [1,2,"Hiện tượng khúc xạ ánh sáng là hiện tượng tia sáng:",["bị đổi hướng khi truyền qua mặt phân cách hai môi trường","bị phản xạ ngược lại","bị hấp thụ hoàn toàn","truyền thẳng không đổi"],0,"Do vận tốc ánh sáng khác nhau ở hai môi trường."],
  /* Hóa học */
  [2,1,"Nước đá khô là tên gọi của:",["CO₂ ở thể rắn","H₂O ở thể rắn","N₂ lỏng","NaCl tinh thể"],0,"CO₂ rắn thăng hoa ở −78,5 °C."],
  [2,2,"Kim loại dẫn điện tốt nhất là:",["bạc","đồng","vàng","nhôm"],0,"Bạc dẫn điện tốt nhất, sau đó là đồng."],
  [2,1,"Thành phần chính của đá vôi là:",["CaCO₃","CaO","Ca(OH)₂","CaCl₂"],0,"Canxi cacbonat."],
  [2,2,"Khí nào là nguyên nhân chính gây hiệu ứng nhà kính?",["CO₂","O₂","N₂","He"],0,"CO₂ giữ nhiệt trong khí quyển."],
  [2,1,"Nguyên tố phổ biến nhất trong vỏ Trái Đất là:",["oxi","silic","sắt","nhôm"],0,"Oxi chiếm khoảng 46% khối lượng vỏ Trái Đất."],
  [2,1,"Công thức hóa học của amoniac là:",["NH₃","NO₂","N₂O","HNO₃"],0,"Amoniac gồm một nguyên tử N và ba nguyên tử H."],
  [2,1,"Kí hiệu hóa học của nguyên tố kali là gì?",null,["K","k"],"Kali: K (từ tiếng Latin kalium)."],
  [2,1,"Dung dịch làm quỳ tím chuyển sang màu đỏ là dung dịch:",["axit","bazơ","muối trung tính","nước cất"],0,"Axit làm quỳ tím hóa đỏ."],
  [2,2,"Hạt nhân của nguyên tử được cấu tạo từ:",["proton và neutron","proton và electron","electron và neutron","chỉ proton"],0,"Electron chuyển động bên ngoài hạt nhân."],
  [2,2,"Chất xúc tác trong phản ứng hóa học:",["làm tăng tốc độ phản ứng mà không bị tiêu hao","làm giảm nhiệt độ cháy của mọi chất","tạo ra sản phẩm mới","luôn làm phản ứng dừng lại"],0,"Chất xúc tác tham gia nhưng được tái tạo sau phản ứng."],
  [2,2,"Kim loại kiềm (Li, Na, K) có tính chất đặc trưng là:",["phản ứng mạnh với nước","không tan trong nước","không phản ứng với oxi","dẫn điện kém"],0,"Chúng phản ứng mạnh với nước tạo kiềm và khí H₂."],
  /* Sinh học */
  [3,1,"Cơ thể người có bao nhiêu cặp nhiễm sắc thể?",null,["23"],"46 nhiễm sắc thể, tức 23 cặp."],
  [3,1,"Cơ quan nào hấp thụ chủ yếu chất dinh dưỡng trong hệ tiêu hóa?",["ruột non","dạ dày","ruột già","thực quản"],0,"Ruột non có nhiều nếp gấp và lông ruột."],
  [3,2,"Hormone nào điều hòa lượng đường trong máu bằng cách giảm đường huyết?",["insulin","adrenalin","testosterone","thyroxin"],0,"Insulin do tuyến tụy tiết ra."],
  [3,1,"Cơ quan trao đổi khí của cá là:",["mang","phổi","da","khí quản"],0,"Mang lấy oxi hòa tan trong nước."],
  [3,2,"Bệnh nào sau đây do virus gây ra?",["cúm","lao","tả","kiết lị do amip"],0,"Cúm do virus influenza."],
  [3,2,"Rễ cây hấp thụ nước và muối khoáng chủ yếu nhờ:",["lông hút","khí khổng","mạch gỗ","lá"],0,"Miền lông hút tăng diện tích hấp thụ."],
  [3,1,"Thiếu vitamin D ở trẻ nhỏ dễ dẫn đến bệnh:",["còi xương","quáng gà","bướu cổ","thiếu máu"],0,"Vitamin D giúp hấp thụ canxi."],
  [3,2,"Cấu trúc không gian của phân tử DNA là:",["chuỗi xoắn kép","chuỗi đơn thẳng","vòng tròn đơn","hình cầu"],0,"Mô hình xoắn kép của Watson và Crick."],
  [3,2,"Sự thụ tinh là sự kết hợp giữa:",["giao tử đực và giao tử cái","hai tế bào xôma","hai nhiễm sắc thể","tế bào chất và nhân"],0,"Tạo thành hợp tử."],
  [3,1,"Nhóm sinh vật nào phân giải xác chết thành chất vô cơ?",["sinh vật phân giải (vi khuẩn, nấm)","sinh vật sản xuất","sinh vật tiêu thụ bậc 1","sinh vật tiêu thụ bậc 2"],0,"Chúng trả chất khoáng về môi trường."],
  [3,1,"Đơn vị phân loại lớn nhất trong hệ thống phân loại sinh vật là:",["giới","loài","chi","họ"],0,"Giới → Ngành → Lớp → Bộ → Họ → Chi → Loài."],
  /* Lịch sử */
  [4,1,"Cuộc kháng chiến toàn quốc chống thực dân Pháp bùng nổ vào ngày nào?",["19/12/1946","2/9/1945","7/5/1954","1/1/1950"],0,"Lời kêu gọi toàn quốc kháng chiến của Chủ tịch Hồ Chí Minh."],
  [4,2,"Chiến dịch Biên giới thu – đông diễn ra vào năm nào?",null,["1950"],"Ta giành quyền chủ động trên chiến trường chính."],
  [4,2,"Khởi nghĩa Tây Sơn bùng nổ vào năm nào?",null,["1771"],"Anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ khởi nghĩa ở Tây Sơn."],
  [4,2,"Nguyễn Huệ lên ngôi hoàng đế, lấy niên hiệu Quang Trung vào năm nào?",null,["1788"],"Tháng 12/1788 tại núi Bân, Phú Xuân."],
  [4,2,"Phong trào Đông du do ai khởi xướng?",["Phan Bội Châu","Phan Châu Trinh","Hoàng Hoa Thám","Nguyễn Thái Học"],0,"Đưa thanh niên sang Nhật học tập để cứu nước."],
  [4,2,"Khởi nghĩa Yên Thế (1884–1913) gắn với tên tuổi của:",["Hoàng Hoa Thám","Phan Đình Phùng","Nguyễn Thiện Thuật","Trương Định"],0,"Đề Thám lãnh đạo nghĩa quân Yên Thế."],
  [4,1,"Chiến tranh thế giới thứ hai kết thúc vào năm nào?",null,["1945"],"Phát xít Đức đầu hàng tháng 5 và Nhật tháng 8/1945."],
  [4,2,"Cách mạng tháng Mười Nga thành công vào năm nào?",null,["1917"],"Dưới sự lãnh đạo của Lê-nin, thành lập nhà nước Xô viết."],
  [4,2,"Cách mạng tư sản Pháp bùng nổ vào năm nào?",null,["1789"],"Sự kiện đánh chiếm ngục Ba-xti ngày 14/7/1789."],
  [4,2,"Đinh Bộ Lĩnh lên ngôi hoàng đế, đặt quốc hiệu Đại Cồ Việt vào năm nào?",null,["968"],"Sau khi dẹp loạn 12 sứ quân."],
  [4,2,"Lê Hoàn đánh tan quân Tống lần thứ nhất vào năm nào?",null,["981"],"Cuộc kháng chiến chống Tống thời Tiền Lê."],
  [4,2,"Trận quyết chiến chiến lược chống Tống trên sông Như Nguyệt do ai chỉ huy?",["Lý Thường Kiệt","Trần Quốc Tuấn","Ngô Quyền","Lê Lợi"],0,"Mùa xuân năm 1077."],
  [4,1,"Quốc gia nào thành lập năm 1776 sau khi Tuyên ngôn Độc lập được thông qua?",["Hợp chúng quốc Hoa Kì","Pháp","Canada","Brazil"],0,"Tuyên ngôn Độc lập Mĩ ngày 4/7/1776."],
  [4,2,"Nhà Mạc do ai thành lập vào năm 1527?",["Mạc Đăng Dung","Lê Lợi","Trần Cảnh","Nguyễn Hoàng"],0,"Mạc Đăng Dung phế truất vua Lê Cung Hoàng."],
  /* Ngữ văn */
  [5,2,"“Chinh phụ ngâm” nguyên tác chữ Hán là của:",["Đặng Trần Côn","Nguyễn Gia Thiều","Hồ Xuân Hương","Nguyễn Khuyến"],0,"Bản dịch Nôm nổi tiếng thường được cho là của Đoàn Thị Điểm."],
  [5,2,"“Truyện Kiều” của Nguyễn Du dựa trên cốt truyện của tác phẩm nào?",["Kim Vân Kiều truyện","Tam quốc diễn nghĩa","Thủy hử","Liêu trai chí dị"],0,"Của Thanh Tâm Tài Nhân (Trung Quốc)."],
  [5,1,"“Đồng chí” là bài thơ của:",["Chính Hữu","Tố Hữu","Hữu Thỉnh","Thanh Hải"],0,"Viết về tình đồng đội của người lính."],
  [5,1,"“Làng” (truyện ngắn) của nhà văn:",["Kim Lân","Nam Cao","Nguyễn Tuân","Tô Hoài"],0,"Kim Lân viết về lão Hai và tình yêu làng."],
  [5,2,"“Hai đứa trẻ” là truyện ngắn của:",["Thạch Lam","Nguyên Hồng","Vũ Trọng Phụng","Nam Cao"],0,"Thạch Lam, nhóm Tự lực văn đoàn."],
  [5,2,"“Việt Bắc” là bài thơ của:",["Tố Hữu","Chế Lan Viên","Huy Cận","Xuân Diệu"],0,"Sáng tác năm 1954."],
  [5,2,"“Tràng giang” là bài thơ của:",["Huy Cận","Xuân Diệu","Lưu Trọng Lư","Nguyễn Bính"],0,"Thuộc phong trào Thơ mới."],
  [5,2,"Phong trào Thơ mới xuất hiện trong khoảng thời gian:",["1932 – 1945","1900 – 1930","1945 – 1954","1954 – 1975"],0,"Mở đầu năm 1932."],
  [5,1,"Biện pháp tu từ “Áo trắng đã về trên phố” (dùng “áo trắng” chỉ học sinh) là:",["hoán dụ","so sánh","nhân hóa","nói quá"],0,"Dùng bộ phận/dấu hiệu để gọi tên đối tượng."],
  [5,1,"“Mùa xuân nho nhỏ” là bài thơ của:",["Thanh Hải","Hữu Thỉnh","Chính Hữu","Phạm Tiến Duật"],0,"Thanh Hải viết khi sắp qua đời."],
  [5,2,"“Lặng lẽ Sa Pa” là truyện ngắn của:",["Nguyễn Thành Long","Nguyễn Quang Sáng","Kim Lân","Nam Cao"],0,"Nhân vật anh thanh niên làm công tác khí tượng."],
  [5,2,"Đặc điểm của truyện ngắn là:",["dung lượng nhỏ, thường xoay quanh một tình huống","dung lượng rất lớn, nhiều tuyến nhân vật","viết bằng thơ","chỉ có lời thoại"],0,"Truyện ngắn tập trung vào một lát cắt cuộc sống."],
  /* Tin học */
  [6,1,"Phần mềm nào sau đây là trình duyệt web?",["Google Chrome","Microsoft Word","Photoshop","Zalo"],0,"Chrome dùng để duyệt web."],
  [6,2,"So với ổ HDD, ổ SSD:",["nhanh hơn, không có bộ phận chuyển động cơ học","chậm hơn","luôn rẻ hơn","dùng đĩa từ quay"],0,"SSD lưu dữ liệu bằng bộ nhớ flash."],
  [6,1,"Bit là gì?",["đơn vị thông tin nhỏ nhất, nhận giá trị 0 hoặc 1","một loại phần mềm","một thiết bị mạng","tên một ngôn ngữ lập trình"],0,"8 bit tạo thành 1 byte."],
  [6,2,"Trong Python, kết quả của \"3\" + \"4\" là:",["\"34\"","7","\"7\"","lỗi cú pháp"],0,"Phép + với chuỗi là nối chuỗi."],
  [6,2,"Trong Python, bool(0) cho kết quả:",["False","True","0","None"],0,"Số 0 được coi là sai."],
  [6,2,"Vòng lặp while lặp lại các lệnh khi:",["điều kiện còn đúng","điều kiện sai","đủ 10 lần","chương trình kết thúc"],0,"Kiểm tra điều kiện trước mỗi lần lặp."],
  [6,2,"Phương thức nào thêm phần tử vào cuối danh sách trong Python?",["append()","insert()","push()","add()"],0,"list.append(x)."],
  [6,2,"Từ khóa nào dùng để định nghĩa hàm trong Python?",["def","func","function","lambda"],0,"def ten_ham():"],
  [6,2,"Giao thức nào thường dùng để gửi thư điện tử?",["SMTP","HTTP","FTP","SSH"],0,"SMTP: Simple Mail Transfer Protocol."],
  [6,2,"Địa chỉ IPv4 gồm bao nhiêu số, mỗi số từ 0 đến 255?",null,["4","bốn"],"Ví dụ 192.168.1.1."],
  [6,2,"Mã hóa dữ liệu nhằm mục đích:",["biến dữ liệu thành dạng không đọc được nếu không có khóa","làm dữ liệu nhẹ hơn","xóa dữ liệu","tăng tốc mạng"],0,"Bảo vệ tính bí mật của thông tin."],
  [6,1,"Wi-Fi là công nghệ:",["mạng không dây","ổ cứng di động","phần mềm soạn thảo","màn hình cảm ứng"],0,"Kết nối thiết bị với mạng không dùng dây cáp."],
  /* Kiến thức chung */
  [7,1,"Thủ đô của Trung Quốc là:",["Bắc Kinh","Thượng Hải","Hồng Kông","Quảng Châu"],0,"Bắc Kinh."],
  [7,1,"Thủ đô của nước Nga là:",["Moskva","Saint Petersburg","Kiev","Minsk"],0,"Moskva (Mát-xcơ-va)."],
  [7,1,"Thủ đô của nước Đức là:",["Berlin","Munich","Frankfurt","Hamburg"],0,"Berlin."],
  [7,1,"Thủ đô của nước Ý là:",["Roma","Milano","Venezia","Napoli"],0,"Roma."],
  [7,1,"Thủ đô của Tây Ban Nha là:",["Madrid","Barcelona","Seville","Valencia"],0,"Madrid."],
  [7,2,"Thủ đô của Brazil là:",["Brasília","Rio de Janeiro","São Paulo","Salvador"],0,"Brasília, không phải Rio."],
  [7,1,"Thủ đô của Hoa Kì là:",["Washington, D.C.","New York","Los Angeles","Chicago"],0,"Washington, D.C."],
  [7,1,"Thủ đô của Vương quốc Anh là:",["Luân Đôn","Manchester","Liverpool","Edinburgh"],0,"Luân Đôn (London)."],
  [7,1,"Hành tinh nào có hệ vành đai nổi tiếng nhất?",["Sao Thổ","Sao Hỏa","Sao Kim","Sao Thủy"],0,"Sao Thổ (Saturn)."],
  [7,1,"Sa mạc nóng lớn nhất thế giới là:",["Sahara","Gobi","Kalahari","Atacama"],0,"Sahara ở Bắc Phi."],
  [7,1,"Động vật có vú duy nhất biết bay thực sự là:",["dơi","sóc bay","cá chuồn","đại bàng"],0,"Dơi có cánh là chi trước biến đổi."],
  [7,2,"Năm ánh sáng là đơn vị đo:",["khoảng cách","thời gian","tốc độ","khối lượng"],0,"Quãng đường ánh sáng đi trong một năm."],
  [7,1,"Thủ đô của Indonesia là:",["Jakarta","Bali","Surabaya","Bandung"],0,"Jakarta."],
  [7,1,"Sông Hồng chảy qua thành phố nào của Việt Nam?",["Hà Nội","Huế","Đà Nẵng","Cần Thơ"],0,"Sông Hồng chảy qua Hà Nội."],
  [7,1,"Thủ đô của Argentina là:",["Buenos Aires","Santiago","Lima","Bogotá"],0,"Buenos Aires."],
  [7,1,"Ngôn ngữ có nhiều người nói tiếng mẹ đẻ nhất thế giới là:",["tiếng Quan Thoại (Trung Quốc)","tiếng Anh","tiếng Tây Ban Nha","tiếng Pháp"],0,"Tiếng Quan Thoại."],
  /* Tiếng Anh */
  [8,1,"I ___ a student.",["am","is","are","be"],0,"I đi với am."],
  [8,1,"He doesn't ___ coffee.",["like","likes","liking","liked"],0,"Sau doesn't dùng động từ nguyên mẫu."],
  [8,1,"We ___ going to the park tomorrow.",["are","is","am","do"],0,"We + are going to."],
  [8,1,"The plural of “tooth” is:",["teeth","tooths","toothes","teeths"],0,"Danh từ bất quy tắc."],
  [8,1,"The opposite of “difficult” is:",null,["easy"],"difficult ↔ easy."],
  [8,2,"She is the ___ student in our class.",["best","goodest","most good","better"],0,"good – better – best."],
  [8,2,"I'll call you when I ___ home.",["get","will get","got","am getting"],0,"Mệnh đề thời gian dùng hiện tại đơn thay cho tương lai."],
  [8,2,"The cake was ___ by my mother.",["made","make","making","makes"],0,"Câu bị động: was + V3."],
  [8,2,"How about ___ out tonight?",["going","go","to go","went"],0,"How about + V-ing."],
  [8,1,"He has worked here ___ five years.",["for","since","in","at"],0,"for + khoảng thời gian."],
  [8,3,"If I were you, I ___ study harder.",["would","will","can","am going to"],0,"Câu điều kiện loại 2."],
  [8,3,"She asked me what my name ___.",["was","is","were","has been"],0,"Câu tường thuật lùi thì."],
  [8,3,"Despite ___ tired, he finished the work.",["being","be","to be","been"],0,"Despite + V-ing."],
  [8,2,"I'd rather ___ at home tonight.",["stay","staying","to stay","stayed"],0,"would rather + V nguyên mẫu."],
  [8,2,"The past participle of “eat” is:",null,["eaten"],"eat – ate – eaten."],
  [8,2,"There aren't ___ eggs left.",["any","some","a","much"],0,"Câu phủ định dùng any."],
  [8,3,"This is the girl ___ father is a doctor.",["whose","who","which","whom"],0,"whose chỉ sở hữu."],
  [8,2,"She ___ here since 2020.",["has lived","lives","lived","is living"],0,"since + mốc thời gian → hiện tại hoàn thành."]
 ];
 const seen=new Set(Q.map(q=>String(q[2]).trim().toLowerCase()));
 let added=0;
 N.forEach(q=>{const k=String(q[2]).trim().toLowerCase();if(seen.has(k))return;seen.add(k);Q.push(q);added++});
 const used=new Set(Q.filter(q=>q.id).map(q=>q.id));
 Q.forEach(q=>{if(q.id)return;let h=5381;for(const c of q[0]+'|'+q[2])h=((h<<5)+h+c.charCodeAt(0))>>>0;let id='U'+h.toString(36);while(used.has(id))id+='x';used.add(id);q.id=id});
 window.__packAdded3=added;
})();

/* ===== Điện thoại: thanh điều hướng dưới + màn chính gọn ===== */
;(function(){
  const app=document.getElementById('app');if(!app||document.getElementById('mnav'))return;
  const css=document.createElement('style');
  css.textContent=`#mnav{display:none}
@media(max-width:700px){
#mnav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:40;background:#1b2545;padding:4px 4px calc(4px + env(safe-area-inset-bottom,0px))}
#mnav[hidden]{display:none}
#mnav button{flex:1;min-width:0;min-height:52px;margin:0;padding:4px 0;background:none;border:0;box-shadow:none;color:#dfe5ff;font-size:12px;line-height:1.3}
#mnav button span{display:block;font-size:20px}
#mnav button[aria-current=page]{background:#ffffff1f;border-radius:12px;color:#fff;font-weight:700}
body.has-mnav{padding-bottom:calc(72px + env(safe-area-inset-bottom,0px))}
body.has-mnav #chat-fab{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}
.game-home-hero>p,.game-home-stats,.game-home-kicker{display:none!important}
body:not(.show-more) .game-home-section~.game-home-section,body:not(.show-more) .game-home-section~.game-home-section~.mu{display:none!important}
}`;
  document.head.appendChild(css);
  const nav=document.createElement('nav');nav.id='mnav';nav.hidden=true;nav.setAttribute('aria-label','Điều hướng chính');
  const items=[['🏠','Trang chủ',()=>home()],['🗺️','Phiêu lưu',()=>map()],['⚔️','Đấu online',()=>partyMenu()],['💎','Cửa hàng',()=>shop()],['☰','Thêm',()=>{home();document.body.classList.add('show-more');const s=app.querySelectorAll('.game-home-section')[1];if(s)s.scrollIntoView()}]];
  let cur=0;
  const mark=()=>[...nav.children].forEach((b,i)=>i===cur?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  items.forEach(([icon,label,go],i)=>{const b=document.createElement('button');b.type='button';b.innerHTML='<span aria-hidden="true">'+icon+'</span>'+label;b.onclick=()=>{cur=i;document.body.classList.remove('show-more');mark();go();if(i<4)scrollTo(0,0)};nav.appendChild(b)});
  document.body.appendChild(nav);
  /* Chỉ hiện ở các màn menu, ẩn khi đang làm câu hỏi hoặc đang trong trận. */
  const sync=()=>{
    const isHome=!!app.querySelector('.game-home-actions'),back=app.querySelector('[onclick="home()"]');
    const show=!app.querySelector('.q')&&(isHome||!!(back&&back.textContent.includes('← Menu')));
    nav.hidden=!show;document.body.classList.toggle('has-mnav',show);
    if(isHome&&cur!==4)cur=0;mark();
  };
  new MutationObserver(sync).observe(app,{childList:true,subtree:true});sync();
})();

/* ===== Phản hồi sao chép mã, gợi ý người mới, lịch sử Elo ===== */
;(function(){
  /* Chạy ở pha capture để thay cho onclick cũ, vốn không báo kết quả. */
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('button[onclick*="clipboard"]');if(!b)return;
    e.stopPropagation();e.preventDefault();
    const m=b.getAttribute('onclick').match(/writeText\('([^']*)'\)/);if(!m)return;
    const old=b.dataset.label||(b.dataset.label=b.textContent);
    const done=t=>{b.textContent=t;setTimeout(()=>{b.textContent=old},2000)};
    if(!navigator.clipboard)return done('Hãy chép mã thủ công');
    navigator.clipboard.writeText(m[1]).then(()=>done('✅ Đã sao chép'),()=>done('Hãy chép mã thủ công'));
  },true);

  let last=null,who=null;
  /* save() là hằng số nên không bọc được: so Elo mỗi khi màn hình được vẽ lại. */
  const track=()=>{
    const rp=typeof S!=='undefined'&&S&&S.rk?Number(S.rk.rp):NaN;
    if(!Number.isFinite(rp))return;
    if(who===PID&&rp!==last){S.rph=(S.rph||[]).concat({t:Date.now(),d:rp-last,rp}).slice(-10);save();}
    who=PID;last=rp;
  };
  const app=document.getElementById('app');
  new MutationObserver(track).observe(app,{childList:true});

  const oldStats=statsScr;
  statsScr=function(){
    oldStats.apply(this,arguments);
    const rows=(S.rph||[]).slice().reverse().map(x=>'<div class="row"><span>'+new Date(x.t).toLocaleDateString('vi-VN')+'</span><b>'+(x.d>0?'+':'')+Number(x.d)+' → '+Number(x.rp)+' Elo</b></div>').join('');
    app.insertAdjacentHTML('beforeend','<div class="c"><h3>📈 Lịch sử Elo</h3>'+(rows||'<p class="mu">Đấu một trận xếp hạng để thấy điểm thay đổi ở đây.</p>')+'</div>');
  };

  const oldHome=home;
  home=function(){
    oldHome.apply(this,arguments);
    const hero=app.querySelector('.game-home-hero');
    if(hero&&!S.ok&&!S.bad&&!app.querySelector('#newbie'))
      hero.insertAdjacentHTML('afterend','<p class="c" id="newbie">👋 Mới chơi? Bấm <b>Phiêu lưu</b> và thắng màn đầu tiên. Đấu online và cửa hàng để sau cũng được.</p>');
  };
})();

/* ===== Cược tri thức + cơ chế Boss/Tinh anh + phòng riêng công bằng ===== */
;(function(){
  const app=document.getElementById('app');
  let bet=false,note='';
  const kind=m=>m&&m.t>0?(m.sub%2?'devour':'chain'):null;
  const TEXT={
    chain:'⛓️ <b>Giáp chuỗi:</b> đúng 2 câu liên tiếp để phá giáp, gây thêm 12% máu quái.',
    devour:'🩸 <b>Nuốt tri thức:</b> mỗi câu sai, quái hồi 15% máu.'
  };
  const paint=()=>{
    if(typeof B==='undefined'||!B||B.ph!=='q'||!B.m)return;
    const q=app.querySelector('.q');if(!q||app.querySelector('#twist'))return;
    const k=kind(B.m);
    q.insertAdjacentHTML('beforebegin','<div id="twist">'+(k?'<p class="fb">'+TEXT[k]+(k==='chain'&&B.m.ch?' <b>(đã 1/2)</b>':'')+'</p>':'')+
      '<button type="button" id="betbtn" class="o" aria-pressed="'+bet+'"></button></div>');
    const b=app.querySelector('#betbtn');
    const label=()=>{b.setAttribute('aria-pressed',bet);b.innerHTML=bet?'🎲 <b>Đang cược!</b> Đúng: thêm sát thương · Sai: ăn thêm đòn':'🎲 Cược tri thức (bấm trước khi trả lời)'};
    b.onclick=()=>{bet=!bet;label()};label();
  };
  new MutationObserver(()=>{
    paint();
    if(note&&typeof B!=='undefined'&&B&&B.ph==='f'){const t=note;note='';app.insertAdjacentHTML('beforeend','<p class="c" role="status">'+t+'</p>')}
  }).observe(app,{childList:true,subtree:true});

  const oldAns=ans;
  ans=function(v){
    if(!B||B.ph!=='q'||!B.m)return oldAns.apply(this,arguments);
    const m=B.m,q=B.cq,k=kind(m);
    const f=v===null?0:B.k_==='c'?(v===q[4]?1:0):B.k_==='f'?fz(v,q[4]):v;
    const msg=[];
    /* Sát thương/phạt thêm được áp trước, để hàm gốc xử lý hạ quái, thua trận và vẽ lại như cũ. */
    const hurtMonster=p=>{const x=Math.min(m.hp-1,Math.round(m.mh*p));if(x>0)m.hp-=x;return Math.max(0,x)};
    if(bet){
      if(f>=1)msg.push('🎲 Cược thắng: thêm '+hurtMonster(.15)+' sát thương');
      else if(f<.5){const x=Math.min(B.hp-1,Math.round(m.atk*.8));if(x>0){B.hp-=x;msg.push('🎲 Cược thua: mất thêm '+x+' HP')}}
    }
    if(k==='chain'){
      if(f>=1){m.ch=(m.ch||0)+1;if(m.ch>=2){m.ch=0;msg.push('⛓️ Phá giáp: thêm '+hurtMonster(.12)+' sát thương')}}else m.ch=0;
    }
    if(k==='devour'&&f<.5){const x=Math.min(m.mh-m.hp,Math.round(m.mh*.15));if(x>0){m.hp+=x;msg.push('🩸 Quái hồi '+x+' máu')}}
    bet=false;note=msg.join(' · ');
    return oldAns.apply(this,arguments);
  };

  /* Phòng riêng: bỏ điểm cộng mua bằng vàng và hoàn lại vàng đã mua. */
  const refund=()=>{
    if(typeof S==='undefined'||!S||!S.csk)return;
    let g=0;Object.keys(S.csk).forEach(c=>{const l=Number(S.csk[c])||0;g+=(l>0?180:0)+(l>1?420:0)});
    delete S.csk;if(g){S.gold+=g}save();
  };
  const oldPQ=partyQuestion;
  partyQuestion=function(){refund();if(S)S.csm={};oldPQ.apply(this,arguments)};
  window.buyPartySkill=function(){};
  const oldShop=shop;
  shop=function(){refund();oldShop.apply(this,arguments);app.querySelectorAll('.c').forEach(c=>{if(/Kỹ năng riêng/.test((c.querySelector('h3')||{}).textContent||''))c.remove()})};
})();

/* ===== Màn hình bắt đầu + nhạc nền (tổng hợp bằng Web Audio, không cần file) ===== */
;(function(){
  const KEY='dtnt-music';
  let on=true;try{on=localStorage.getItem(KEY)!=='0'}catch(e){}
  let ctx=null,master=null,timer=null,step=0,next=0;
  const CH=[[220,261.6,329.6],[174.6,220,261.6],[261.6,329.6,392],[196,246.9,293.7]];
  const note=(f,t,dur,vol,type)=>{
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);
  };
  const fight=()=>typeof B!=='undefined'&&!!B&&(B.ph==='q'||B.ph==='f')&&!!document.querySelector('#app .q');
  const tick=()=>{
    while(next<ctx.currentTime+.25){
      const hot=fight(),len=hot?.2:.34,c=CH[Math.floor(step/8)%4];
      note(c[[0,1,2,1][step%4]]*2,next,len*1.6,.12,'triangle');
      if(step%8===0)note(c[0]/2,next,len*7,.2,'sine');
      if(hot&&step%2===0)note(c[0]/2,next,.12,.18,'square');
      next+=len;step++;
    }
  };
  const play=()=>{
    if(!on||document.hidden)return;
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!ctx){ctx=new AC();master=ctx.createGain();master.gain.value=.35;master.connect(ctx.destination)}
    ctx.resume();
    if(!timer){next=ctx.currentTime+.05;timer=setInterval(tick,100)}
  };
  const stop=()=>{clearInterval(timer);timer=null;if(ctx)ctx.suspend()};
  document.addEventListener('visibilitychange',()=>document.hidden?stop():play());

  const css=document.createElement('style');
  css.textContent=`#musicbtn{position:fixed;right:12px;top:calc(14px + env(safe-area-inset-top,0px));z-index:45;width:44px;height:44px;margin:0;padding:0;border-radius:50%;font-size:20px}
#start{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;color:#fff;background:radial-gradient(circle at 50% 35%,#31458a,#0b1026 75%)}
#start .big{font-size:88px;animation:flo 2.4s ease-in-out infinite}
#start h1{margin:0;color:#fff;font-size:clamp(32px,9vw,56px);line-height:1.2}
#start p{margin:0;color:#cdd6ff}
#start button{min-width:220px;min-height:56px;font-size:20px;font-weight:700;border:0;border-radius:16px;background:#ffd977;color:#1b2545}
@keyframes flo{50%{transform:translateY(-10px)}}
@media(prefers-reduced-motion:reduce){#start .big{animation:none}}`;
  document.head.appendChild(css);

  const btn=document.createElement('button');btn.id='musicbtn';btn.type='button';
  const label=()=>{btn.textContent=on?'🔊':'🔇';btn.setAttribute('aria-label',on?'Tắt nhạc nền':'Bật nhạc nền')};
  btn.onclick=()=>{on=!on;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}label();on?play():stop()};
  label();document.body.appendChild(btn);

  /* Trình duyệt chỉ cho phát nhạc sau một lần chạm, nên nút Bắt đầu cũng là nút mở âm thanh. */
  const s=document.createElement('div');s.id='start';s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label','Màn hình bắt đầu');
  s.innerHTML='<div class="big" aria-hidden="true">⚔️</div><h1>ĐẤU TRƯỜNG<br>TRI THỨC</h1><p>Học để mạnh hơn</p><button type="button">▶ Bắt đầu</button>';
  const b=s.querySelector('button');
  b.onclick=()=>{s.remove();play()};
  document.body.appendChild(s);b.focus();
})();

/* ===== Tài khoản, hướng dẫn, màn nhân vật gọn, màn bắt đầu sinh động ===== */
;(function(){
  const app=document.getElementById('app'),AK='dtnt-acc';
  const el=(tag,attr,html)=>{const e=document.createElement(tag);Object.assign(e,attr);if(html)e.innerHTML=html;return e};
  const get=()=>{try{return JSON.parse(localStorage.getItem(AK))}catch(e){return null}};
  const api=async b=>{let r,d;try{r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(b)});d=await r.json()}catch(e){throw Object.assign(new Error('Không kết nối được máy chủ. Hãy kiểm tra Wi‑Fi/4G rồi thử lại.'),{status:0})}if(!r.ok)throw Object.assign(new Error(d.error||('Máy chủ trả về lỗi '+r.status)),{status:r.status});return d};
  document.head.appendChild(el('style',{textContent:`
.sheet{position:fixed;inset:0;z-index:2100;background:#0b1026e6;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
.sheet>div{width:min(420px,100%);max-height:100%;overflow:auto;margin:0}
.sheet input{width:100%;box-sizing:border-box;margin:6px 0;min-height:44px;font-size:16px}
.sheet button{width:100%;margin:6px 0;min-height:46px}
#chargrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}
#chargrid button{width:100%;min-width:0;min-height:72px;margin:0;padding:6px;font-size:13px;line-height:1.3;background:var(--pn)!important;color:inherit!important;border:1px solid #8886!important;box-shadow:none!important}
#treebox>summary{cursor:pointer;padding:14px;font-weight:700}
#start .orb{position:absolute;font-size:34px;opacity:.55;animation:rise 7s linear infinite;pointer-events:none}
@keyframes rise{from{transform:translateY(40vh) rotate(-20deg);opacity:0}30%{opacity:.6}to{transform:translateY(-55vh) rotate(25deg);opacity:0}}
#start h1{background:linear-gradient(90deg,#fff,#ffd977,#7de3ff,#fff);background-size:300%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 4s linear infinite}
@keyframes shine{to{background-position:300%}}
#start button{animation:pulse 1.5s ease-in-out infinite;position:relative}@keyframes pulse{50%{box-shadow:0 0 0 14px #ffd97722}}
@media(prefers-reduced-motion:reduce){#start .orb{display:none}#start h1,#start button{animation:none}}`}));

  /* ---------- Hồ sơ gắn với tài khoản ---------- */
  let sent='';
  const enter=d=>{
    const a=get(),id='acc_'+a.id.replace(/[^\p{L}\p{N}]/gu,'_');
    let local=ldP(id);const cloud=d.profile&&Object.assign(D(),d.profile);
    if(!local&&!cloud){ /* tài khoản mới: CHUYỂN (không sao chép) tiến trình chưa thuộc ai trên máy */
      const old=PL().filter(x=>!x[1].owner).sort((x,y)=>(y[1].last||0)-(x[1].last||0))[0];
      local=Object.assign(D(),old?old[1]:{nm:a.name});
      if(old){
        const j=JSON.stringify(Object.assign({},old[1],{owner:a.id}));LS.s('rpgP_'+old[0],j);LS.s('rpgB_'+old[0],j);
        const x=IX();x.ids=x.ids.filter(i=>i!==old[0]);wIX(x);
      }
    }
    S=cloud&&(!local||(cloud.last||0)>=(local.last||0))?cloud:local;
    fix(); /* bổ sung các trường game cần, sửa luôn hồ sơ đã bị thiếu */
    S.owner=a.id;S.nm=S.nm||a.name;PID=id;
    const ix=IX();if(!ix.ids.includes(id)){ix.ids.push(id);wIX(ix)}
    PSAVE();home();
    if(!S.tut)tour();
  };
  const push=()=>{
    const a=get();if(!a||!S||S.owner!==a.id)return;
    const j=JSON.stringify(S);if(j===sent)return;
    api({op:'save',id:a.id,session:a.session,profile:S}).then(()=>{sent=j}).catch(()=>{});
  };
  setInterval(push,20000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)push()});

  const resume=async()=>{
    const a=get();if(!a)return loginForm();
    try{enter(await api({op:'load',id:a.id,session:a.session}))}
    catch(e){if(e.status===401){localStorage.removeItem(AK);loginForm()}else enter({})}
  };

  function loginForm(){
    if(document.getElementById('login'))return;
    const w=el('div',{id:'login',className:'sheet'},'<div class="c"><h2>👤 Tài khoản</h2><p class="mu">Tạo một lần, lần sau bấm Bắt đầu là vào chơi ngay.</p><input id="an" autocomplete="username" maxlength="16" placeholder="Tên người chơi"><input id="ap" type="password" autocomplete="current-password" placeholder="Mật khẩu (từ 6 ký tự)"><p class="fb" id="ae" role="alert" hidden></p><button type="button" data-op="register">Tạo tài khoản</button><button type="button" data-op="login" class="l">Tôi đã có tài khoản</button><div id="gbtn"></div></div>');
    document.body.appendChild(w);
    const err=m=>{const e=w.querySelector('#ae');e.hidden=false;e.textContent=m};
    const done=d=>{localStorage.setItem(AK,JSON.stringify({id:d.id,session:d.session,name:d.name}));w.remove();enter(d)};
    w.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>api({op:b.dataset.op,name:w.querySelector('#an').value,pass:w.querySelector('#ap').value}).then(done).catch(e=>err(e.message)));
    api({op:'config'}).then(c=>{
      if(!c.google)return;
      const sc=el('script',{src:'https://accounts.google.com/gsi/client'});
      sc.onload=()=>{google.accounts.id.initialize({client_id:c.google,callback:r=>api({op:'google',credential:r.credential}).then(done).catch(e=>err(e.message))});google.accounts.id.renderButton(w.querySelector('#gbtn'),{theme:'outline',size:'large',width:280})};
      document.head.appendChild(sc);
    }).catch(()=>{});
  }
  const logout=async()=>{
    if(!confirm('Đăng xuất khỏi tài khoản này?'))return;
    push();const a=get();if(a)await api({op:'logout',id:a.id,session:a.session}).catch(()=>{});
    localStorage.removeItem(AK);location.reload();
  };

  /* ---------- Hướng dẫn ---------- */
  const STEPS=[['👋','Chào mừng!','Trả lời đúng để đánh quái, kiếm vàng và lên cấp.'],['🗺️','Phiêu lưu','Đi qua từng vùng đất theo môn học rồi hạ Boss. Nên bắt đầu ở đây.'],['🎲','Cược tri thức','Chắc đáp án thì cược để gây thêm sát thương. Sai sẽ ăn thêm đòn.'],['⛓️','Boss và Tinh anh','Có con bị phá giáp khi bạn đúng liên tiếp, có con hồi máu khi bạn sai. Đọc dòng gợi ý trên câu hỏi.'],['🧙','Nhân vật','Cộng chỉ số, mở cây kỹ năng, rèn trang bị và xếp thẻ bài.'],['⚔️','Đấu online','Đấu xếp hạng hoặc tạo phòng 1v1, 2v2, tự do với bạn bè.'],['💎','Cửa hàng và nhiệm vụ','Làm thử thách hằng ngày lấy vàng, mua vật phẩm hỗ trợ.'],['☰','Thêm','Bảng xếp hạng, thống kê, sổ tay lỗi sai, tài khoản và xem lại hướng dẫn.']];
  function tour(){
    if(document.getElementById('tour'))return;
    let i=0;const w=el('div',{id:'tour',className:'sheet'});document.body.appendChild(w);
    const end=()=>{w.remove();S.tut=1;PSAVE()};
    const draw=()=>{const s=STEPS[i];w.innerHTML='<div class="c" role="dialog" aria-modal="true" style="text-align:center"><div style="font-size:56px">'+s[0]+'</div><h2>'+s[1]+'</h2><p>'+s[2]+'</p><p class="mu">'+(i+1)+'/'+STEPS.length+'</p><button type="button">'+(i<STEPS.length-1?'Tiếp ›':'Vào chơi')+'</button><button type="button" class="l">Bỏ qua</button></div>';const [n,k]=w.querySelectorAll('button');n.onclick=()=>{if(++i<STEPS.length)draw();else end()};k.onclick=end;n.focus()};
    draw();
  }

  /* ---------- Sắp xếp màn hình ---------- */
  const tidy=()=>{
    const grid=app.querySelector('.game-home-section~.game-home-section .game-home-actions');
    const a=get();
    if(grid&&!grid.querySelector('#accbtn')){
      const acc=el('button',{id:'accbtn',type:'button',className:'fx-in',textContent:a?'👤 '+a.name+' · Đăng xuất':'👤 Đăng nhập'});acc.onclick=a?logout:loginForm;
      const help=el('button',{type:'button',className:'fx-in',textContent:'❓ Hướng dẫn'});help.onclick=tour;
      grid.append(acc,help);
    }
    const tree=app.querySelector('.character-skill-tree-slot');
    if(tree&&!app.querySelector('#chargrid')){
      const btns=[...app.querySelectorAll('button')].filter(b=>/^(lookScr|smith|clsSel|stats|eqp|cardsScr)\(\)/.test(b.getAttribute('onclick')||''));
      if(!btns.length)return;
      app.querySelectorAll('[onclick="skillTreeScr()"]').forEach(b=>b.remove());
      const g=el('div',{id:'chargrid'});g.append(...btns);
      const back=app.querySelector(':scope>[onclick="home()"]'),top=app.querySelector(':scope>.top');
      if(top){if(back)top.after(back);(back||top).after(g)}
      const d=el('details',{id:'treebox',className:'c'},'<summary>🌌 Cây kỹ năng (bấm để mở)</summary>');tree.before(d);d.append(tree);
    }
  };
  new MutationObserver(tidy).observe(app,{childList:true,subtree:true});tidy();

  /* ---------- Màn bắt đầu: một lần bấm là vào game ---------- */
  const s=document.getElementById('start');
  if(s){
    ['📐','⚡','🧪','🧬','📚','🌍','💻','🐉'].forEach((t,i)=>s.appendChild(el('span',{className:'orb',textContent:t,style:'left:'+(6+i*12)+'%;animation-delay:'+(-i*1.3)+'s'})));
    s.querySelector('p').textContent='7 môn học · Hạ Boss · Đấu cùng bạn bè';
    const b=s.querySelector('button'),go=b.onclick;b.onclick=()=>{go();resume()};
  }
})();

/* ===== Góc học tập: săn quái trí nhớ (lặp lại ngắt quãng), thi thử, bản đồ thành thạo ===== */
;(function(){
  const app=document.getElementById('app'),DAY=864e5,WAIT=[0,1,3,7];
  const MC=()=>Q.filter(q=>kd(q)==='c');
  const key=q=>q[0]+'|'+q[2];
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const today=()=>new Date().toLocaleDateString('sv');
  /* b: 0 mới sai, 1–3 đang thuần, 4 đã thuần phục */
  const record=(q,ok,track)=>{
    S.lz=S.lz||{};const k=key(q);let c=S.lz[k];
    const t=S.tk=S.tk||{},s=t[q[0]]=t[q[0]]||[0,0];s[1]++;if(ok)s[0]++;
    if(!c){if(ok&&!track)return;c=S.lz[k]={b:ok?1:0,due:0};if(ok){c.due=Date.now()+DAY;return}}
    else if(ok){if(c.due>Date.now())return;c.b=Math.min(4,c.b+1)}else c.b=0;
    c.due=Date.now()+(WAIT[c.b]||0)*DAY;
  };
  const studied=()=>{
    const d=today(),x=S.std||{d:'',n:0};if(x.d===d)return;
    const y=new Date(Date.now()-DAY).toLocaleDateString('sv');S.std={d,n:x.d===y?x.n+1:1};
  };
  const due=()=>{const L=S.lz||{},n=Date.now();return MC().filter(q=>{const c=L[key(q)];return c&&c.b<4&&c.due<=n})};
  const page=h=>{app.innerHTML=H()+h;scrollTo(0,0)};
  const BACK='<button class="l" onclick="home()">← Menu</button>';

  window.studyScr=function(){
    const t=S.tk||{},L=S.lz||{},n=due().length,tamed=Object.values(L).filter(c=>c.b>=4).length,streak=S.std&&S.std.d>=new Date(Date.now()-DAY).toLocaleDateString('sv')?S.std.n:0;
    const subs=SJ.map((j,i)=>({j,i,n:MC().filter(q=>q[0]===i).length,s:t[i]})).filter(x=>x.n);
    page(BACK+'<div class="c"><h2>📚 Góc học tập</h2><p>🔥 Chuỗi ngày học: <b>'+streak+'</b> · 🐾 Đã thuần phục: <b>'+tamed+'</b></p><button id="hunt">👾 Săn quái trí nhớ ('+(n?n+' con đang chờ':'gặp câu mới')+')</button><p class="mu">Câu bạn sai sẽ biến thành quái, quay lại sau 1, 3 và 7 ngày. Đúng đủ 4 lần là thuần phục.</p></div><div class="c"><h3>🗺️ Bản đồ thành thạo</h3>'+subs.map(x=>{const p=x.s?Math.round(x.s[0]/x.s[1]*100):null;return '<div style="margin:12px 0"><b>'+x.j[1]+' '+x.j[0]+'</b> <span class="mu">'+(p===null?'chưa làm':p+'% đúng'+(p<60?' · nên ôn':''))+'</span><div style="height:8px;background:#8883;border-radius:8px"><div style="height:8px;border-radius:8px;width:'+(p||0)+'%;background:'+(p<60?'#d9822b':'#2a9d74')+'"></div></div><button class="l" data-ex="'+x.i+'">📝 Thi thử 10 câu</button></div>'}).join('')+'</div>');
    app.querySelector('#hunt').onclick=()=>{
      let list=shuffle(due()).slice(0,10);
      if(list.length<10){const fresh=shuffle(MC().filter(q=>!(S.lz||{})[key(q)]));
        /* ưu tiên môn yếu nhất */
        const rate=q=>{const s=(S.tk||{})[q[0]];return s?s[0]/s[1]:.5};
        fresh.sort((a,b)=>rate(a)-rate(b));list=list.concat(fresh.slice(0,10-list.length))}
      run(list,false);
    };
    app.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>run(shuffle(MC().filter(q=>q[0]===Number(b.dataset.ex))).slice(0,10),true));
  };

  function run(list,exam){
    if(!list.length)return;
    let i=0,ok=0,iv=null;const wrong=[],end=Date.now()+8*60000;
    const explain=(q,a)=>'<div class="c"><p>'+pEsc(q[2])+'</p>'+(a!==undefined?'<p class="mu">Bạn chọn: '+pEsc(a===null?'chưa trả lời':q[3][a])+'</p>':'')+'<p>✅ Đáp án: <b>'+pEsc(q[3][q[4]])+'</b></p>'+(q[5]?'<p class="mu">💡 '+pEsc(q[5])+'</p>':'')+'</div>';
    const finish=()=>{
      clearInterval(iv);if(exam)list.slice(i).forEach(q=>wrong.push([q,null]));
      studied();save();
      page(BACK+'<div class="c"><h2>'+(exam?'📝 Điểm thi thử: '+(ok*10/list.length).toFixed(1)+'/10':'👾 Hạ '+ok+'/'+list.length+' quái')+'</h2><p>'+(wrong.length?'Xem lại những câu sai bên dưới.':'Không sai câu nào. Quá đỉnh!')+'</p><button id="again">Về góc học tập</button></div>'+wrong.map(w=>explain(w[0],w[1])).join(''));
      app.querySelector('#again').onclick=studyScr;
    };
    const ask=()=>{
      const q=list[i];
      page('<div class="c"><p class="mu">'+(exam?'📝 Thi thử · <span id="left"></span>':'👾 Quái '+pEsc(SJ[q[0]][0]))+' · Câu '+(i+1)+'/'+list.length+'</p><div class="q">'+pEsc(q[2])+'</div>'+q[3].map((v,k)=>'<button class="o" data-k="'+k+'">'+pEsc(v)+'</button>').join('')+'<p><button class="l" id="quit">Dừng</button></p></div>');
      app.querySelector('#quit').onclick=()=>{clearInterval(iv);save();studyScr()};
      app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
        const a=Number(b.dataset.k),good=a===q[4],was=(S.lz||{})[key(q)],reward=!exam&&good&&was&&was.due<=Date.now()&&was.b<4;
        record(q,good,!exam);if(good)ok++;else wrong.push([q,a]);
        if(reward)S.gold+=5;save();
        const next=()=>{if(++i<list.length)ask();else finish()};
        if(exam)return next();
        page('<div class="c"><h3>'+(good?'✔ Chính xác!'+(reward?' +5 🪙':''):'✘ Quái thoát rồi, nó sẽ quay lại')+'</h3></div>'+explain(q)+'<button id="nx">Tiếp ›</button>');
        app.querySelector('#nx').onclick=next;
      });
      clock();
    };
    const clock=()=>{const e=app.querySelector('#left');if(e){const s=Math.max(0,Math.round((end-Date.now())/1000));e.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}};
    if(exam)iv=setInterval(()=>{if(!app.querySelector('#left'))return clearInterval(iv);clock();if(Date.now()>=end)finish()},500);
    ask();
  }

  /* Câu làm trong trận cũng được đưa vào lịch ôn. */
  const oldAns=ans;
  ans=function(v){
    if(B&&B.ph==='q'&&B.cq&&B.k_==='c'){record(B.cq,v===B.cq[4],false);studied()}
    return oldAns.apply(this,arguments);
  };

  const card=()=>{
    const hero=app.querySelector('.game-home-hero');if(!hero||app.querySelector('#studycard'))return;
    const n=due().length,b=document.createElement('button');b.id='studycard';b.className='daily-home-card';b.style.width='100%';
    b.textContent='📚 Học tập & ôn thi'+(n?' · '+n+' câu cần ôn hôm nay':'');b.onclick=studyScr;hero.after(b);
  };
  new MutationObserver(card).observe(app,{childList:true,subtree:true});card();
})();

/* ===== Câu lạc bộ, tự luận, mở khóa theo tiến độ, hướng dẫn từng tính năng ===== */
;(function(){
  const app=document.getElementById('app');
  const acc=()=>{try{return JSON.parse(localStorage.getItem('dtnt-acc'))}catch(e){return null}};
  const api=async b=>{const a=acc();if(!a)throw new Error('Đăng nhập trong mục Thêm để dùng.');const r=await fetch('/api/club',{method:'POST',body:JSON.stringify(Object.assign({id:a.id,session:a.session},b))});const d=await r.json();if(!r.ok)throw new Error(d.error);return d};
  const BACK='<button class="l" onclick="home()">← Menu</button>';
  const page=h=>{app.innerHTML=H()+BACK+h;scrollTo(0,0)};
  const sheet=(title,text)=>{const w=document.createElement('div');w.className='sheet';w.innerHTML='<div class="c" role="dialog" aria-modal="true"><h2>'+title+'</h2><p>'+text+'</p><button type="button">Đã hiểu</button></div>';document.body.appendChild(w);w.querySelector('button').onclick=()=>w.remove()};
  const $q=s=>app.querySelector(s);

  window.clubScr=async function(op,extra){
    let d;
    try{d=await api(Object.assign({op:op||'get'},extra))}catch(e){if(op){alert(e.message);return}return page('<div class="c"><h2>🏰 Câu lạc bộ</h2><p>'+pEsc(e.message)+'</p></div>')}
    if(!op&&d.club){const pts=Number(S.ok)||0;d=await api({op:'points',points:pts}).catch(()=>d)}
    const c=d.club;
    if(!c){
      page('<div class="c"><h2>🏰 Câu lạc bộ</h2><input id="cn" maxlength="24" placeholder="Tên câu lạc bộ mới"><button id="mk">Tạo câu lạc bộ</button><hr><input id="cc" maxlength="8" placeholder="Mã mời 8 ký tự"><button id="jn">Tham gia</button></div>');
      $q('#mk').onclick=()=>clubScr('create',{name:$q('#cn').value});$q('#jn').onclick=()=>clubScr('join',{code:$q('#cc').value});return;
    }
    page('<div class="c"><h2>🏰 Câu lạc bộ '+pEsc(c.name)+'</h2><p>Mã mời: <b>'+c.code+'</b></p>'+c.members.map((m,i)=>'<div class="row"><span>'+(i+1)+'. '+pEsc(m.n)+'</span><b>'+Number(m.p)+' câu đúng</b></div>').join('')+'<button class="l" id="lv">Rời câu lạc bộ</button></div><div class="c"><h3>✍️ '+(c.lead?'Bài cần chấm':'Bài đã gửi')+'</h3>'+(c.essays.slice().reverse().map(e=>'<details><summary>'+pEsc(e.who)+' · '+(e.score==null?'chưa chấm':e.score+'/10')+'</summary><p class="mu">'+pEsc(e.topic)+'</p><p style="white-space:pre-wrap">'+pEsc(e.text)+'</p>'+(e.note?'<p class="fb">'+pEsc(e.note)+'</p>':'')+(c.lead?'<input type="number" min="0" max="10" placeholder="Điểm" data-s="'+e.i+'"><textarea placeholder="Nhận xét" data-n="'+e.i+'"></textarea><button data-g="'+e.i+'">Lưu điểm</button>':'')+'</details>').join('')||'<p class="mu">Chưa có bài.</p>')+'</div>');
    $q('#lv').onclick=()=>{if(confirm('Rời câu lạc bộ?'))clubScr('leave')};
    app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const i=b.dataset.g,v=$q('[data-s="'+i+'"]').value;if(v==='')return alert('Nhập điểm từ 0 đến 10.');clubScr('grade',{essay:i,score:Number(v),note:$q('[data-n="'+i+'"]').value})});
  };

  const TOPICS=['Toán: Giải phương trình x² − 5x + 6 = 0, trình bày đầy đủ các bước.','Vật lí: Vì sao người ngồi trên xe bị chúi về trước khi xe phanh gấp?','Hóa học: Trình bày cách phân biệt dung dịch HCl và NaOH bằng quỳ tím.','Sinh học: So sánh tế bào nhân sơ và tế bào nhân thực.','Ngữ văn: Viết đoạn văn khoảng 200 chữ về ý nghĩa của việc tự học.','Tiếng Anh: Write 80–100 words about your favourite school subject.'];
  window.essayScr=function(){
    page('<div class="c"><h2>✍️ Luyện tự luận</h2><select id="tp">'+TOPICS.map(t=>'<option>'+t+'</option>').join('')+'</select><textarea id="tx" rows="10" maxlength="4000" style="width:100%;box-sizing:border-box;font-size:16px" placeholder="Viết bài của bạn ở đây"></textarea><p class="mu">Tự kiểm tra: có mở bài và kết luận, mỗi ý một đoạn, có giải thích vì sao, đã soát chính tả.</p><button id="sc">📨 Gửi câu lạc bộ chấm</button><button id="ai">🤖 AI chấm thử</button><div id="fb" role="status"></div></div>');
    const tx=$q('#tx'),tp=$q('#tp'),out=m=>{const e=$q('#fb');if(e)e.innerHTML='<p class="fb" style="white-space:pre-wrap">'+pEsc(m)+'</p>'};
    tx.value=S.draft||'';tx.oninput=()=>{S.draft=tx.value;save()};
    const send=op=>{if(tx.value.trim().length<30)return out('Bài cần ít nhất 30 ký tự.');out('Đang gửi…');api({op,topic:tp.value,text:tx.value}).then(d=>out(op==='ai'?d.feedback+'\n\n(AI có thể chấm sai, hãy hỏi lại thầy cô.)':d.club?'Đã gửi cho trưởng câu lạc bộ.':'Bạn cần vào một câu lạc bộ trước.')).catch(e=>out(e.message))};
    $q('#sc').onclick=()=>send('submit');$q('#ai').onclick=()=>send('ai');
  };

  /* ---------- Mở khóa theo số câu đã trả lời ---------- */
  const FEATS=[['Cửa hàng',5,'Dùng vàng mua vật phẩm trước khi vào trận.'],['Câu lạc bộ',10,'Tạo hoặc nhập mã mời, thi đua số câu đúng và gửi bài tự luận cho trưởng nhóm chấm.'],['Endless',15,'Quái xuất hiện theo đợt, càng sâu càng khó. Chọn một môn để luyện.'],['Đấu online',25,'Đấu xếp hạng hoặc tạo phòng riêng rồi gửi mã cho bạn.'],['Tháp',40,'Leo từng tầng và chọn buff để đi xa hơn.']];
  const done=()=>S?(Number(S.ok)||0)+(Number(S.bad)||0)+Object.values(S.tk||{}).reduce((n,x)=>n+x[1],0):0;
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('.game-home-actions button,#mnav button,#world-sidebar button');if(!b||!S)return;
    const f=FEATS.find(f=>b.textContent.includes(f[0]));
    if(f&&!(S.unl||[]).includes(f[0])&&done()<f[1]){e.stopPropagation();e.preventDefault();sheet('🔒 '+f[0],'Trả lời thêm '+(f[1]-done())+' câu để mở khóa. '+f[2])}
  },true);
  const unlock=()=>{
    if(!S||!$q('.game-home-hero'))return;
    const open=FEATS.filter(f=>done()>=f[1]).map(f=>f[0]);
    if(!S.unl){S.unl=open;save();return} /* người chơi cũ: không báo dồn */
    const fresh=FEATS.find(f=>open.includes(f[0])&&!S.unl.includes(f[0]));
    if(fresh&&!document.querySelector('.sheet')){S.unl.push(fresh[0]);save();sheet('🎉 Mở khóa: '+fresh[0],fresh[2])}
  };

  /* ---------- Hướng dẫn theo màn hình ---------- */
  const GUIDE=[[/Góc học tập/,'Săn quái để ôn câu sai theo lịch. Thi thử có 10 câu trong 8 phút. Thanh màu cho biết môn nào cần ôn.'],[/Câu lạc bộ/,'Người tạo là trưởng nhóm, được chấm bài. Gửi mã mời cho bạn cùng lớp. Bảng xếp theo số câu đúng.'],[/tự luận/,'Chọn đề, viết bài (tự lưu nháp), rồi gửi câu lạc bộ hoặc nhờ AI chấm thử.'],[/Cửa hàng/,'Vật phẩm mua bằng vàng kiếm được khi chơi.'],[/Đấu online/,'Đấu xếp hạng hoặc phòng riêng. Ai đúng trước đánh trước.'],[/Nhân vật|kỹ năng/i,'Cộng điểm thuộc tính, mở cây kỹ năng, rèn và trang bị đồ.'],[/Vùng đất|Vực sâu/,'Thắng màn trước để mở màn sau, hạ Boss để sang vùng mới.'],[/Endless/,'Chọn môn, chiến đấu qua nhiều đợt quái.'],[/Bảng xếp hạng/,'So điểm Elo với người chơi khác.'],[/Thống kê/,'Xem tỉ lệ đúng và lịch sử của bạn.']];
  const decorate=()=>{
    const cards=$q('.game-home-section~.game-home-section .game-home-actions');
    const study=$q('#studycard');
    if(study&&!$q('#essaycard')){
      [['essaycard','✍️ Luyện tự luận',essayScr],['clubcard','🏰 Câu lạc bộ',()=>clubScr()]].forEach(([id,t,fn])=>{const b=document.createElement('button');b.id=id;b.className='daily-home-card';b.style.width='100%';b.textContent=t;b.onclick=()=>{const f=FEATS.find(f=>t.includes(f[0]));if(f&&done()<f[1]&&!(S.unl||[]).includes(f[0]))return sheet('🔒 '+f[0],'Trả lời thêm '+(f[1]-done())+' câu để mở khóa.');fn()};study.after(b)});
    }
    const back=$q('[onclick="home()"]'),h=$q('h2');
    if(back&&h&&!$q('#howto')&&!$q('.q')){
      const g=GUIDE.find(g=>g[0].test(h.textContent));
      if(g){const b=document.createElement('button');b.id='howto';b.type='button';b.className='l';b.textContent='❓ Cách dùng';b.onclick=()=>sheet('❓ Cách dùng',g[1]);back.after(b)}
    }
    unlock();
  };
  new MutationObserver(decorate).observe(app,{childList:true,subtree:true});decorate();
})();


/* ===== Mobile comfort pass: readable controls, safe-area and keyboard ===== */
;(function(){
  if(document.getElementById('mobile-comfort-pass'))return;
  const style=document.createElement('style');style.id='mobile-comfort-pass';
  style.textContent=`
  @media(max-width:700px){
    *,*::before,*::after{box-sizing:border-box}
    button,input,select,textarea{touch-action:manipulation}
    body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}
    body.has-mnav{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}
    #mnav{min-height:58px;padding:5px 5px calc(5px + env(safe-area-inset-bottom,0px));box-shadow:0 -5px 22px #080d1e30;backdrop-filter:blur(14px)}
    #mnav button{min-height:48px;font-size:11px;white-space:nowrap}
    #mnav button span{font-size:19px;line-height:1.2;margin-bottom:2px}
    .w{width:100%;max-width:100%;padding:12px 12px 20px!important}
    #app{min-width:0;width:100%;overflow-wrap:anywhere}
    #app .c{padding:13px;margin:9px 0;border-radius:14px}
    #app h1{font-size:clamp(24px,7vw,32px);line-height:1.18}
    #app h2{font-size:clamp(19px,5.4vw,25px);line-height:1.25}
    #app p,#app .mu,#app small{line-height:1.5}
    #app button,#app .tile{min-height:44px}
    #app input,#app select,#app textarea{font-size:16px!important;max-width:100%}
    #app .card{width:clamp(92px,28vw,112px);min-height:138px}
    #app .cg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;justify-items:center}
    #app .cg .card{width:100%;max-width:132px;margin:0}
    .sheet{align-items:flex-start;padding:calc(12px + env(safe-area-inset-top,0px)) 12px calc(12px + env(safe-area-inset-bottom,0px))}
    .sheet>div{max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow-y:auto;overscroll-behavior:contain}
    #login .c{margin:auto}
    #login button{min-height:48px}
    #chat-fab{bottom:calc(84px + env(safe-area-inset-bottom,0px))!important}
    .game-home-section{min-width:0}
  }
  @media(max-width:380px){
    #mnav button{font-size:10px}
    #app .c{padding:11px}
    #app .cg{gap:6px}
  }
  @media(orientation:landscape) and (max-height:520px) and (max-width:900px){
    .sheet{align-items:flex-start}
    .sheet>div{max-height:calc(100dvh - 16px);}
    #start{overflow-y:auto;justify-content:flex-start;padding-top:12px}
    #start .big{font-size:52px}
    #start h1{font-size:30px}
  }
  @media(prefers-reduced-motion:reduce){#mnav{backdrop-filter:none}}
  `;
  document.head.appendChild(style);
})();

/* Compact mobile layout: keep desktop unchanged. */
;(function(){
 const st=document.createElement('style');
 st.textContent=`
 @media(max-width:700px){
 #app.w{padding-left:10px!important;padding-right:10px!important}
 .game-home-hero{padding:12px!important;margin-bottom:8px!important}
 .game-home-actions{gap:6px!important}
 .game-home-actions button{min-height:48px!important;padding:8px!important;gap:6px!important}
 .game-home-actions .g-ico{width:28px!important;height:28px!important;font-size:17px!important}
 .game-home-section{padding:8px!important;margin:8px 0!important}
 .home-quick-nav{margin:5px 0 8px!important;gap:6px!important}
 .home-quick-nav>*{min-height:40px!important;padding:6px 9px!important}
 #app .c{margin-bottom:8px}
 }
 `;
 document.head.appendChild(st);
})();

/* ===== Mục tiêu học mỗi ngày: 20 câu ===== */
;(function(){
  const app=document.getElementById('app'),GOAL=20;
  const total=()=>Object.values((S&&S.tk)||{}).reduce((n,x)=>n+x[1],0);
  const draw=()=>{
    const hero=app.querySelector('.game-home-hero');if(!S||!hero||app.querySelector('#goal'))return;
    const d=new Date().toLocaleDateString('sv');
    if(!S.goal||S.goal.d!==d){S.goal={d,base:total(),got:false};save()}
    const n=Math.min(GOAL,Math.max(0,total()-S.goal.base));
    let msg=n<GOAL?'Còn '+(GOAL-n)+' câu để nhận 30 🪙':'Hoàn thành! Hẹn bạn ngày mai.';
    if(n>=GOAL&&!S.goal.got){S.goal.got=true;S.gold+=30;save();msg='Hoàn thành! +30 🪙'}
    hero.insertAdjacentHTML('afterend','<div class="c" id="goal"><b>🎯 Mục tiêu hôm nay: '+n+'/'+GOAL+' câu</b><progress max="'+GOAL+'" value="'+n+'" style="width:100%"></progress><span class="mu">'+msg+'</span></div>');
  };
  new MutationObserver(draw).observe(app,{childList:true,subtree:true});draw();
})();
