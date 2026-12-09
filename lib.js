// Shared arcade library: lobby (name + colour + room code), PeerJS rooms, input, canvas loop.
// Real-time games are host-authoritative: guests stream key bits, the host simulates and broadcasts state.
const Arcade=(()=>{
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL=['#e63946','#2a9d8f','#e9c46a','#457b9d','#9b5de5','#f4a261','#ff6fb5','#6c757d'],CN=['Red','Teal','Yellow','Blue','Purple','Orange','Pink','Gray'];
const BOTN=['Ava','Max','Leo','Mia','Zed'];
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null};
const me=ls('arc_me')||(()=>{const m=Math.random().toString(36).slice(2,12);ls('arc_me',m);return m})();
const css=`:root{--bg:#f4efe6;--card:#fff;--ink:#1d1d1f;--mut:#6b6b70;--line:#c9c2b3;--ac:#1a7f4b;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1b1c1f;--card:#26272b;--ink:#eee;--mut:#9a9aa2;--line:#45464c;--ac:#3fbf7f}}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:620px;margin:0 auto;padding:8px}h1{font-size:18px;margin:4px 0 8px;letter-spacing:2px;text-align:center;text-transform:uppercase}
a.back{display:inline-block;color:var(--mut);text-decoration:none;margin:2px 0 6px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:8px}
button,input{font:inherit;border-radius:10px;border:1px solid var(--line);padding:9px 14px;background:var(--card);color:var(--ink)}
button{background:var(--ac);color:#fff;border:0;font-weight:600;margin:4px 6px 0 0}button.g{background:var(--card);color:var(--ink);border:1px solid var(--line)}button:disabled{opacity:.4}
.sw{width:42px;height:34px;padding:0;margin:3px 6px 3px 0;border:3px solid transparent}.sw[aria-pressed=true]{border-color:var(--ink)}.sw:disabled{opacity:.2}
.lg{font-size:13px;color:var(--mut)}.cd{font:700 30px ui-monospace,Menlo,monospace;letter-spacing:8px;text-align:center}
.p{display:flex;align-items:center;gap:8px;padding:3px 0}.p u{width:14px;height:14px;border-radius:50%;display:block;flex:none}
.cv{width:100%;height:auto;background:#000;border-radius:8px;display:block;touch-action:none}
.pad{display:none;justify-content:space-between;align-items:center;padding:8px 2px;user-select:none;-webkit-user-select:none;touch-action:none}
@media (pointer:coarse){.pad{display:flex}}
.pad button{width:58px;height:58px;margin:3px;border-radius:50%;font-size:18px;padding:0;touch-action:none;background:#444}
.dp{display:grid;grid-template-columns:repeat(3,64px)}.ab{display:flex}
.ov{text-align:center;padding:6px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
// ---- input
const input={l:0,r:0,u:0,d:0,a:0,b:0},B={l:1,r:2,u:4,d:8,a:16,b:32};
const KM={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'a',KeyJ:'a',KeyZ:'a',KeyK:'b',KeyX:'b'};
let playing=false;
const bits=()=>(input.l?1:0)|(input.r?2:0)|(input.u?4:0)|(input.d?8:0)|(input.a?16:0)|(input.b?32:0);
addEventListener('keydown',e=>{const k=KM[e.code];if(!k||!playing||e.target.tagName=='INPUT')return;input[k]=1;e.preventDefault()});
addEventListener('keyup',e=>{const k=KM[e.code];if(!k)return;input[k]=0});
addEventListener('blur',()=>{for(const k in input)input[k]=0});
function pad(root,lab={},hide=[]){const d=document.createElement('div');d.className='pad';
 const gp={l:'2/1',u:'1/2',d:'3/2',r:'2/3'},btn=(k,t)=>hide.includes(k)?'':`<button data-k="${k}" ${gp[k]?`style="grid-area:${gp[k]}"`:''}>${t}</button>`;
 d.innerHTML=`<div class="dp">${btn('l','◀')}${btn('u','▲')}${btn('d','▼')}${btn('r','▶')}</div><div class="ab">${btn('b',lab.b||'B')}${btn('a',lab.a||'A')}</div>`;
 d.querySelectorAll('button').forEach(b=>{const k=b.dataset.k;b.addEventListener('pointerdown',e=>{e.preventDefault();input[k]=1});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>{input[k]=0}));b.addEventListener('contextmenu',e=>e.preventDefault())});
 root.appendChild(d);return d}
function canvas(root,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;c.className='cv';root.appendChild(c);return{c,g:c.getContext('2d')}}
function loop(step,draw){let raf,acc=0,last=performance.now(),dead=0;
 const f=t=>{if(dead)return;acc+=Math.min(100,t-last);last=t;let n=0;while(acc>=16.667&&n<6){step();acc-=16.667;n++}if(n>=6)acc=0;draw();raf=requestAnimationFrame(f)};
 raf=requestAnimationFrame(f);return()=>{dead=1;cancelAnimationFrame(raf)}}
// ---- rooms
function run(cfg){
 const app=$('#app'),S={scr:'menu',name:ls('arc_name')||'',col:Math.max(0,+ls('arc_col')||0),np:Math.min(2,cfg.max),msg:'',code:'',players:[],host:false,peer:null,conns:{},hc:null,stop:null,ctx:null,solo:false,tm:null,iv:null,ci:location.hash.slice(1).toUpperCase()};
 const bc=m=>Object.values(S.conns).forEach(c=>{try{c.open&&c.send(m)}catch(e){}});
 const free=c=>S.players.some(p=>p.c==c)?COL.findIndex((_,k)=>!S.players.some(p=>p.c==k)):c;
 const lobbyMsg=()=>({t:'lobby',players:S.players});
 const sync=()=>{bc(lobbyMsg());render()};
 function stopGame(){if(S.stop){try{S.stop()}catch(e){}}S.stop=null;clearInterval(S.iv);S.ctx=null;playing=false;$('main').style.maxWidth='620px'}
 function leave(){stopGame();clearTimeout(S.tm);try{S.peer&&S.peer.destroy()}catch(e){}Object.assign(S,{peer:null,conns:{},hc:null,host:false,solo:false,players:[],code:''})}
 function begin(players){stopGame();S.scr='game';app.innerHTML='<div id="gm"></div>';playing=true;$('main').style.maxWidth='960px';
  const host=S.host||S.solo;
  const ctx={players,me,isHost:host,solo:S.solo,root:$('#gm'),keys:{},onInput:null,onState:null,onLeave:null,
   bcast:d=>{if(S.host)bc({t:'g',d})},send:d=>{if(S.hc&&S.hc.open)S.hc.send({t:'in',d})},
   exit:()=>{if(!host)return;if(S.solo){stopGame();S.scr='menu';render();return}bc({t:'back'});stopGame();S.scr='lobby';render()}};
  S.ctx=ctx;let last=-1,lt=0;
  S.iv=setInterval(()=>{const b=bits();if(host)ctx.keys[me]=b;else if(S.hc&&S.hc.open&&(b!=last||Date.now()-lt>250)){last=b;lt=Date.now();S.hc.send({t:'k',b})}},33);
  S.stop=cfg.start(ctx)||null}
 const need=()=>{S.name=S.name.trim().slice(0,14);if(!S.name){S.msg='Enter your name first.';render();return false}ls('arc_name',S.name);ls('arc_col',S.col);return true};
 function solo(){if(!need())return;S.solo=true;const P=[{id:me,name:S.name,c:S.col}];
  if(cfg.solo=='bots')for(let i=1;i<Math.min(S.np,cfg.max);i++)P.push({id:'bot'+i,name:BOTN[i-1],c:COL.findIndex((_,k)=>!P.some(p=>p.c==k)),bot:1});
  S.players=P;begin(P)}
 function create(){if(!need())return;const L='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<5;i++)c+=L[Math.floor(Math.random()*L.length)];
  leave();S.code=c;S.host=true;S.msg='';location.hash=c;S.players=[{id:me,name:S.name,c:S.col}];
  S.peer=new Peer('arc-'+cfg.id+'-'+c);
  S.peer.on('error',e=>{leave();S.scr='menu';S.msg=e.type=='unavailable-id'?'That code is in use. Try again.':'Connection problem ('+e.type+')';render()});
  S.peer.on('open',()=>{S.scr='lobby';render()});
  S.peer.on('connection',cn=>{
   cn.on('data',d=>{
    if(d.t=='hello'){
     if(S.players.some(p=>p.id==d.id)){S.conns[d.id]=cn;cn._id=d.id;if(S.scr=='game')cn.send({t:'start',players:S.players});else bc(lobbyMsg());return}
     if(S.scr=='game'||S.players.length>=cfg.max){cn.send({t:'err',m:S.scr=='game'?'That game already started.':'That game is full.'});return}
     S.players.push({id:d.id,name:String(d.name||'Player').slice(0,14),c:free(+d.c||0)});S.conns[d.id]=cn;cn._id=d.id;sync()}
    else if(d.t=='col'&&cn._id&&S.scr=='lobby'){const p=S.players.find(x=>x.id==cn._id);if(p&&!S.players.some(x=>x.c==d.c)&&COL[d.c]){p.c=d.c;sync()}}
    else if(d.t=='k'&&S.ctx&&cn._id)S.ctx.keys[cn._id]=d.b|0;
    else if(d.t=='in'&&S.ctx&&S.ctx.onInput&&cn._id)S.ctx.onInput(cn._id,d.d)});
   cn.on('close',()=>{const id=cn._id;if(!id||S.conns[id]!==cn)return;delete S.conns[id];
    if(S.scr=='lobby'){S.players=S.players.filter(p=>p.id!=id);sync()}else if(S.ctx&&S.ctx.onLeave)S.ctx.onLeave(id)})});
  render()}
 function join(c){c=(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<4){S.msg='Enter a valid game code';render();return}if(!need())return;
  leave();S.code=c;S.scr='joining';S.msg='';location.hash=c;render();
  const fail=m=>{if(S.scr!='joining')return;leave();S.scr='menu';S.msg=m;render()};
  S.peer=new Peer();S.peer.on('error',()=>fail('No game found with that code.'));
  S.peer.on('open',()=>{const hc=S.hc=S.peer.connect('arc-'+cfg.id+'-'+c,{reliable:true});
   hc.on('open',()=>hc.send({t:'hello',id:me,name:S.name,c:S.col}));
   hc.on('data',d=>{
    if(d.t=='lobby'){S.players=d.players;if(S.scr!='game'){S.scr='lobby';clearTimeout(S.tm);render()}}
    else if(d.t=='start'){S.players=d.players;clearTimeout(S.tm);begin(d.players)}
    else if(d.t=='g'&&S.ctx&&S.ctx.onState)S.ctx.onState(d.d);
    else if(d.t=='back'){stopGame();S.scr='lobby';render()}
    else if(d.t=='err'){const m=d.m;S.scr='joining';fail(m)}});
   hc.on('close',()=>{if(S.scr=='menu')return;leave();S.scr='menu';S.msg='The host left the game.';render()})});
  S.tm=setTimeout(()=>fail('No game found with that code.'),10000)}
 const sw=(sel,dis)=>COL.map((x,k)=>`<button class="sw" data-a="col" data-n="${k}" style="background:${x}" aria-label="${CN[k]}${dis(k)?' (taken)':''}" aria-pressed="${k==sel}" ${dis(k)?'disabled':''}>${dis(k)?'✕':''}</button>`).join('');
 function render(){if(S.scr=='game')return;
  let h=`<h1>${esc(cfg.title)}</h1>`;
  if(S.scr=='menu'){
   h+=`<a class="back" href="index.html">← All games</a><div class="card"><input id="nm" maxlength="14" placeholder="Your name" aria-label="Your name" value="${esc(S.name)}"><div class="lg" style="margin-top:8px">Color</div>${sw(S.col,()=>false)}</div>`;
   if(cfg.solo){const cnt=cfg.solo=='bots'&&cfg.max>2?'<div class="lg" style="margin-top:6px">Players (you + AI)</div>'+Array.from({length:cfg.max-1},(_,i)=>`<button class="${i+2==S.np?'':'g'}" data-a="np" data-n="${i+2}" aria-pressed="${i+2==S.np}">${i+2}</button>`).join('')+'<br>':'';
    h+='<div class="card"><b>Single player</b>'+(cfg.solo=='bots'?cnt+'<button data-a="solo">Play vs AI</button>':'<div class="lg" style="margin:4px 0">'+esc(cfg.soloNote||'')+'</div><button data-a="solo">Play solo</button>')+'</div>'}
   h+=`<div class="card"><b>Multiplayer</b><div><button data-a="create">Create a game</button></div><div class="lg">You get a code to share with friends. ${cfg.min}–${cfg.max} players.</div><div style="margin-top:8px"><input id="ci" maxlength="6" placeholder="CODE" aria-label="Game code" value="${esc(S.ci)}" style="text-transform:uppercase;width:7em"> <button data-a="join">Join</button></div>${S.msg?`<div class="lg" style="margin-top:6px">${esc(S.msg)}</div>`:''}</div>`}
  else if(S.scr=='joining')h+=`<div class="card"><p class="lg">Connecting to ${esc(S.code)}…</p><button class="g" data-a="leave">Cancel</button></div>`;
  else if(S.scr=='lobby'){const mi=S.players.findIndex(p=>p.id==me),mp=S.players[mi]||{c:0};
   h+=`<div class="card"><div class="cd">${esc(S.code)}</div><div class="lg" style="text-align:center">Game code (${S.players.length}/${cfg.max})</div></div><div class="card">${S.players.map(p=>`<div class="p"><u style="background:${COL[p.c]}"></u><b>${esc(p.name)}</b>${p.id==me?' (you)':''}${S.host&&p.id==me?' · host':''}</div>`).join('')}<div class="lg" style="margin-top:8px">Your color</div>${sw(mp.c,k=>S.players.some(p=>p.c==k&&p.id!=me))}</div><div class="card">${S.host?`<button data-a="start" ${S.players.length<cfg.min?'disabled':''}>Start game</button>`:'<div class="lg">Waiting for the host to start…</div>'}<button class="g" data-a="leave">Leave</button></div>`}
  app.innerHTML=h}
 document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(!a||S.scr=='game')return;const k=a.dataset.a;
  if(k=='col'){const c=+a.dataset.n;if(S.scr=='menu'){S.col=c;ls('arc_col',c);render()}else{const p=S.players.find(x=>x.id==me);if(S.host){if(p&&!S.players.some(x=>x.c==c)){p.c=c;ls('arc_col',c);sync()}}else if(S.hc&&S.hc.open){S.col=c;ls('arc_col',c);S.hc.send({t:'col',c})}}}
  else if(k=='np'){S.np=+a.dataset.n;render()}else if(k=='solo')solo();else if(k=='create')create();else if(k=='join')join(S.ci);
  else if(k=='leave'){leave();S.scr='menu';location.hash='';render()}
  else if(k=='start'&&S.host&&S.players.length>=cfg.min){bc({t:'start',players:S.players});begin(S.players)}});
 document.addEventListener('input',e=>{if(e.target.id=='nm')S.name=e.target.value;if(e.target.id=='ci')S.ci=e.target.value});
 render()}
return{run,COL,CN,B,input,bits,pad,canvas,loop,esc,me}})();
