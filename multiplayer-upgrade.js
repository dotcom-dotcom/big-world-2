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
  un=room.on('party',function(msg){if(!PARTY||msg.isMe)return;const d=msg.data||{};if(d.type==='start'&&PARTY.state==='lobby')partyStart(d.seed,d.mode,d.subject)});
  unP=room.onPeers(function(){if(!PARTY)return;if(PARTY.state==='lobby')partyLobbyDraw();else if(PARTY.state==='play')partyProgress()});
  PARTY.un=un;PARTY.unP=unP;
  await room.presence({party:1,partyHost:host?1:0,partyNick:String(S.nm||'Người chơi').slice(0,16),partyAv:S.av||'🧙',partyScore:0,partyI:0,partyDone:0,partyCls:classId()});
  if(PARTY)partyLobbyDraw();
 }catch(e){try{if(un)un();if(unP)unP();if(room)await room.leave()}catch(_){}PARTY=null;app.innerHTML=H()+'<div class=c><h2>Không vào được phòng</h2><p>Mã phòng không hợp lệ, phòng đã đủ 6 người hoặc máy chủ đang bận.</p><button onclick="partyMenu()">Quay lại</button></div>'}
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
 const out=[];while(out.length<10&&pool.length){const j=Math.floor(rnd()*pool.length);out.push(pool[j]);pool.splice(j,1)}
 return out;
};
partyStart=function(seed,mode,subject){
 if(!PARTY||PARTY.state!=='lobby')return;
 PARTY.mode=mode||'ffa';PARTY.subject=subject==null?'all':subject;PARTY.qs=partyQuestions(seed,PARTY.subject);
 if(PARTY.qs.length<10){alert('Môn này chưa đủ 10 câu trắc nghiệm/điền đáp án đã duyệt. Hãy chọn Tất cả môn.');partyLobbyDraw();return}
 PARTY.i=0;PARTY.score=0;PARTY.answers=[];PARTY.done=false;PARTY.state='play';
 PARTY.room.presence({partyScore:0,partyI:0,partyDone:0,partyMode:PARTY.mode,partyCls:classId()}).catch(function(){});
 partyQuestion();
};
partyQuestion=function(){
 if(!PARTY||PARTY.state!=='play')return;
 const q=PARTY.qs[PARTY.i],kind=kd(q),limit=kind==='f'?25:20,lv=skillLevel(classId()),bonus=lv===2?6:lv===1?2:0;
 PARTY.qStart=Date.now();PARTY.qLimit=limit;PARTY.skillBonus=bonus;
 let answerHtml='';
 if(kind==='c')answerHtml=q[3].map((v,i)=>'<button class=o onclick="partyAnswer('+i+')">'+pEsc(v)+'</button>').join('');
 else answerHtml='<input id=panswer autocomplete=off placeholder="Nhập đáp án" onkeydown="if(event.key===\'Enter\')partyAnswerInputGo()"><button class=b onclick="partyAnswerInputGo()">Trả lời</button>';
 const labels={duel:'⚔️ 1v1',teams:'🛡️ 2v2',ffa:'🔥 Tự do'};
 app.innerHTML=H()+'<div class=c><div class=row><b>'+labels[PARTY.mode]+'</b><span>Câu '+(PARTY.i+1)+'/10 · <span id=ptimer>'+limit+'</span>s</span></div><p class=mu>'+pEsc(className())+' · '+(bonus?'✨ Kỹ năng class +'+bonus+' điểm/câu đúng':'Chưa có kỹ năng class')+'</p><p class=mu id=pprogress></p><small>'+pEsc(SJ[q[0]][0])+' · '+['Dễ','Vừa','Khó'][q[1]-1]+'</small><div class=q>'+pEsc(q[2])+'</div>'+answerHtml+'<p><button onclick="partyLeave()">Rời phòng</button></p></div>';
 const inp=document.querySelector('#panswer');if(inp)inp.focus();clearInterval(PARTY.timer);
 PARTY.timer=setInterval(function(){if(!PARTY||PARTY.state!=='play')return;const left=limit-(Date.now()-PARTY.qStart)/1000,e=document.querySelector('#ptimer');if(e)e.textContent=Math.max(0,Math.ceil(left));if(left<=0)partyAnswer(null)},200);
 partyProgress();
};
partyAnswer=function(v){
 if(!PARTY||PARTY.state!=='play')return;
 clearInterval(PARTY.timer);const q=PARTY.qs[PARTY.i],kind=kd(q),left=Math.max(0,PARTY.qLimit-(Date.now()-PARTY.qStart)/1000);
 const ok=v!==null&&(kind==='c'?v===q[4]:fz(v,q[4])>=1),points=ok?10+Math.min(10,Math.floor(left/2))+(PARTY.skillBonus||0):0;
 PARTY.score+=points;PARTY.answers.push({ok,value:v===null?'Hết giờ':kind==='c'?q[3][v]:String(v)});PARTY.i++;
 PARTY.room.presence({partyScore:PARTY.score,partyI:PARTY.i,partyDone:PARTY.i>=10?1:0}).catch(function(){});
 if(PARTY.i<10)partyQuestion();else partyFinish();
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
  e.textContent='Đội A: '+totals[0]+' điểm · Đội B: '+totals[1]+' điểm · '+ps.map(p=>(p.presence.partyNick||'Người chơi')+' '+(p.presence.partyI||0)+'/10').join(' · ');
 }else e.textContent=ps.map(p=>(p.presence.partyNick||'Người chơi')+': '+(p.presence.partyScore||0)+' điểm ('+(p.presence.partyI||0)+'/10)').join(' · ');
};
partyFinish=function(){
 if(!PARTY)return;clearInterval(PARTY.timer);PARTY.state='result';PARTY.done=true;
 PARTY.room.presence({partyScore:PARTY.score,partyI:10,partyDone:1}).catch(function(){});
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
mmStart=function(){
 _mmStartVisual();
 if(ON.st!=='q')return;
 const c=app.querySelector('.c');if(!c)return;
 const visual=document.createElement('div');visual.className='queue-arena';
 visual.innerHTML='<div><div class=queue-orbit></div><div class=queue-vs><span class=qv>🧙</span><b>VS</b><span class=qv>❔</span></div><div class=queue-search>ĐANG TÌM ĐỐI THỦ<span class=queue-dots></span></div><div class=queue-meter><i></i></div><p style="opacity:.8;margin:10px 0 0">Đấu trường đang dò tìm đối thủ ngang trình</p></div>';
 c.insertBefore(visual,c.querySelector('#mmc'));
 const tip=document.createElement('p');tip.className='mu';tip.textContent='Giữ màn hình mở để không bỏ lỡ trận đấu. Bạn sẽ thấy thông tin đối thủ ngay khi ghép thành công.';c.appendChild(tip);
};
const _mtTickVisual=mtTick;
mtTick=function(){
 _mtTickVisual();
 if(!OM||OM.state!=='wait')return;
 const host=app.querySelector('.c');if(!host)return;
 let panel=host.querySelector('.queue-vs-card');
 if(!panel){panel=document.createElement('div');panel.className='queue-vs-card';const p=host.querySelector('#mtm');if(p)p.insertAdjacentElement('afterend',panel)}
 const peers=OM.nr.peers().filter(p=>!p.isMe&&p.presence&&p.presence.rdy===1);
 const op=peers[0];
 panel.innerHTML='<div class=queue-fighter><span class=qf-avatar>🧙</span><b>'+pEsc(S.nm||'Bạn')+'</b><small>'+S.rk.rp+' điểm · Sẵn sàng</small></div><div class=queue-vs-mark>VS</div><div class=queue-fighter><span class=qf-avatar>'+(op?pEsc(op.presence.av||'🧙'):'❔')+'</span><b>'+(op?pEsc(op.presence.nick||'Đối thủ'):'Đang tìm…')+'</b><small>'+(op?((+op.presence.rp||1000)+' điểm · Sẵn sàng'):'Đang chờ đối thủ')+'</small></div>';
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
.arena-countdown{position:fixed;inset:0;z-index:10001;display:grid;place-items:center;overflow:hidden;pointer-events:none;color:#fff;background:radial-gradient(circle at center,#253d70ed,#080d1cf7 72%);animation:arenaCurtain .28s ease-out both}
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
'body{background-image:radial-gradient(ellipse at 8% 4%,rgba(67,119,180,.12),transparent 32%),radial-gradient(ellipse at 92% 18%,rgba(174,133,57,.10),transparent 28%),radial-gradient(ellipse at 50% 100%,rgba(50,145,126,.08),transparent 38%)}\\n'+
'.w{position:relative;isolation:isolate}\\n'+
'.w:before{content:"✦　·　✧　　　✦　　·　✧";position:fixed;z-index:-1;top:13vh;right:3vw;color:var(--gd);opacity:.22;font-size:clamp(18px,3vw,34px);letter-spacing:.35em;pointer-events:none;animation:worldTwinkle 5s ease-in-out infinite alternate}\\n'+
'.w:after{content:"◈";position:fixed;z-index:-1;left:3vw;bottom:12vh;color:var(--ac);opacity:.13;font-size:clamp(48px,8vw,100px);pointer-events:none;animation:worldFloat 7s ease-in-out infinite}\\n'+
'.c{position:relative;overflow:hidden;box-shadow:0 5px 18px rgba(20,35,70,.045);border-radius:15px;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}\\n'+
'.c:before{content:"";position:absolute;inset:0 0 auto;height:3px;background:linear-gradient(90deg,transparent,var(--ac),var(--gd),transparent);opacity:.55;pointer-events:none}\\n'+
'.c:after{content:"✧";position:absolute;right:12px;top:8px;color:var(--gd);opacity:.22;font-size:1.1rem;pointer-events:none}\\n'+
'button{transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}\\n'+
'button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 4px 12px rgba(20,35,70,.12)}\\n'+
'button:active:not(:disabled){transform:translateY(1px) scale(.98)}\\n'+
'.q{line-height:1.65}\\n'+
'@keyframes worldTwinkle{from{opacity:.1;transform:translateY(0)}to{opacity:.34;transform:translateY(-9px)}}\\n'+
'@keyframes worldFloat{50%{transform:translateY(-16px) rotate(12deg)}}\\n'+
'@media(max-width:520px){.w:before{right:1vw;top:8vh}.w:after{left:0;bottom:8vh}}\\n'+
'@media(prefers-reduced-motion:reduce){.w:before,.w:after{animation:none!important}}';
document.head.appendChild(style);
console.info('[Question Pack] Added '+EXTRA.length+' questions; total '+Q.length);
})();
