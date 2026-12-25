(function(){
'use strict';
const btn=document.createElement('button');btn.textContent='📚 Học mỗi ngày';btn.className='b';btn.style.cssText='position:fixed;right:12px;bottom:12px;z-index:1000;padding:10px 14px;border-radius:12px';document.body.appendChild(btn);
const panel=document.createElement('dialog');panel.style.cssText='max-width:min(92vw,560px);width:100%;border:1px solid #889;border-radius:16px;padding:20px;color:#202640;background:#fff;max-height:85vh;overflow:auto';document.body.appendChild(panel);
let peer,tok,questions=[];
async function post(path,data){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw Error(j.error||'Lỗi kết nối');return j}
async function connect(){const uid=localStorage.getItem('rpgUid');tok=localStorage.getItem('rpgTok');if(!uid||!tok)throw Error('Hãy vào game và đăng nhập trước.');const h=await post('/api/hello',{uid,tok,tab:'study'+Math.random().toString(36).slice(2,8)});peer=h.peer;}
function clear(){panel.replaceChildren();const close=document.createElement('button');close.textContent='✕ Đóng';close.onclick=()=>panel.close();panel.appendChild(close)}
function add(tag,txt){const e=document.createElement(tag);e.textContent=txt;panel.appendChild(e);return e}
function showError(e){add('p',e.message||'Lỗi kết nối')}
function list(){clear();add('h2','📚 Câu hỏi mỗi ngày');questions.forEach(q=>{const b=add('button',q.subject+' — '+q.question);b.style.cssText='display:block;width:100%;text-align:left;margin:8px 0;padding:10px;border-radius:8px';b.onclick=()=>question(q)})}
function question(q){clear();add('h3',q.subject);add('p',q.question);const a=document.createElement('textarea');a.maxLength=2000;a.placeholder='Nhập câu trả lời...';a.style.cssText='width:100%;min-height:100px';panel.appendChild(a);const b=add('button','Chấm bài bằng AI');b.onclick=async()=>{if(!a.value.trim())return;b.disabled=true;try{const r=await post('/api/study/grade',{peer,tok,id:q.id,answer:a.value});add('p','Điểm: '+r.score+'/10');add('p',r.feedback);add('p','Đáp án: '+r.answer);add('p',r.explanation)}catch(e){showError(e);b.disabled=false}};const back=add('button','Danh sách');back.onclick=list}
btn.onclick=async()=>{clear();add('p','Đang tải câu hỏi...');panel.showModal();try{await connect();const d=await post('/api/study/daily',{peer,tok});questions=d.questions;list()}catch(e){showError(e)}};
})();