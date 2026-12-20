'use strict';
const $=id=>document.getElementById(id), canvas=$('space'), ctx=canvas.getContext('2d');
const id=crypto.randomUUID(), channel=new BroadcastChannel('portaltab-sync-red');
const R=22, tau=Math.PI*2;
let w,h, peer=null, gate=null, seen=0, drag=null, trail=[], raf, closed=false;
let version=0, author=id, owner=id, hits=0, ball;
$('id').textContent='ID '+id.slice(0,6).toUpperCase();

let leftId=null;
function bounds(){
 if(leftId)return {x:leftId===id?-innerWidth:0,y:-innerHeight,w:innerWidth,h:innerHeight};
 const border=Math.max(0,(outerWidth-innerWidth)/2);
 return {x:screenX+border,y:screenY+Math.max(0,outerHeight-innerHeight-border),w:innerWidth,h:innerHeight};
}
function opening(a,b){
 const dx=b.x+b.w/2-a.x-a.w/2,dy=b.y+b.h/2-a.y-a.h/2;
 const horizontal=Math.abs(dx)/(a.w+b.w)>Math.abs(dy)/(a.h+b.h);
 const d=horizontal?dx:dy, sign=Math.sign(d);
 const gap=Math.abs(d)-(horizontal?a.w+b.w:a.h+b.h)/2;
 const lo=horizontal?Math.max(a.y,b.y)-a.y:Math.max(a.x,b.x)-a.x;
 const hi=horizontal?Math.min(a.y+a.h,b.y+b.h)-a.y:Math.min(a.x+a.w,b.x+b.w)-a.x;
 if(gap < -60 || gap>(horizontal?140:225) || hi-lo<2*R)return null;
 return {horizontal,sign,lo,hi,side:horizontal?(sign>0?'Right':'Left'):(sign>0?'Bottom':'Top')};
}
function update(){
 gate=peer?opening(bounds(),peer.box):null;
 $('status').textContent=gate?gate.side+' portal':peer?'Peer found':'Solo';
 $('status').classList.toggle('live',!!peer);
 $('pair').disabled=!!gate && !leftId;
 $('pair').textContent=leftId?'Auto align':peer && !gate?'Set as left':peer?'✓　Linked · '+peer.from.slice(0,4):'⊞　Open second window';
 $('hint').textContent=!peer?'Drag to launch  ·  Open a second window to connect':!gate?'Snap windows together or click Set as left in the left window':owner===id?'Drag toward the glowing edge':"Ball in peer window · Reset to bring it here";
}
function send(type,payload={}){
 if(!closed)channel.postMessage({type,from:id,box:bounds(),version,author,owner,hits,...payload});
}
function claim(vx=0,vy=0,x=w/2,y=h*.47){
 version++;
 author=owner=id;
 ball={x,y,vx,vy};
 drag=null;
 trail=[];
 update();
 send('claim');
}
function disconnect(){
 leftId=null;
 peer=null;
 if(owner!==id)claim();
 update();
}
function heartbeat(){
 if(peer && performance.now()-seen>1450)disconnect();
 update();
 send('beat');
}
function receive(m){
 if(m.from===id || (peer && m.from!==peer.from))return;
 if(m.type==='bye'){if(peer)disconnect();return;}
 if(m.type==='align')leftId=m.leftId;
 peer=m;
 seen=performance.now();
 if(m.version>version || (m.version===version && m.author>author)){
  ({version,author,owner,hits}=m);
  drag=null;
  trail=[];
  ball=null;
  if(owner===id && m.type==='pass'){
   const a=bounds();
   const {horizontal,sign,across,depth,vx,vy}=m;
   const normal=sign>0?R+depth:(horizontal?w:h)-R-depth;
   const tangent=across-(horizontal?a.y:a.x);
   ball={x:horizontal?normal:tangent,y:horizontal?tangent:normal,vx,vy};
   last=performance.now();
  }
 }
 update();
 if(m.type==='hello'||m.type==='align')send('beat');
}
channel.onmessage=e=>receive(e.data);
function pass(horizontal,sign,depth){
 const a=bounds();
 const {x,y,vx,vy}=ball;
 const across=horizontal?a.y+y:a.x+x;
 owner=peer.from;
 ball=null;
 version++;
 hits++;
 author=id;
 send('pass',{horizontal,sign,depth,across,vx,vy});
 update();
}
function step(dt){
 if(!ball || drag)return;
 ball.x+=ball.vx*dt;
 ball.y+=ball.vy*dt;
 for(const horizontal of [true,false]){
  const k=horizontal?'x':'y',v=horizontal?'vx':'vy',size=horizontal?w:h;
  const t=horizontal?ball.y:ball.x;
  const sign=ball[k]<R?-1:ball[k]>size-R?1:0;
  if(!sign)continue;
  const depth=sign<0?R-ball[k]:ball[k]-size+R;
  if(ball[v]*sign>0 && gate?.horizontal===horizontal && gate.sign===sign && t>=gate.lo+R && t<=gate.hi-R){
   pass(horizontal,sign,depth);
   return;
  }
  ball[k]=sign<0?R+depth:size-R-depth;
  ball[v]=-sign*Math.abs(ball[v]);
 }
}
function resize(){
 w=innerWidth;h=innerHeight;
 const scale=Math.min(devicePixelRatio,2);
 canvas.width=w*scale;canvas.height=h*scale;
 canvas.style.width=w+'px';canvas.style.height=h+'px';
 ctx.setTransform(scale,0,0,scale,0,0);
 if(ball){
  ball.x=Math.max(R,Math.min(w-R,ball.x));
  ball.y=Math.max(R,Math.min(h-R,ball.y));
 }
 update();
 send('beat');
}
function aim(dx,dy){
 const s=Math.min(4,1450/(Math.hypot(dx,dy)||1));
 return {vx:dx*s,vy:dy*s};
}
canvas.onpointerdown=e=>{
 if(e.button || drag)return;
 canvas.setPointerCapture(e.pointerId);
 claim(0,0,e.clientX,e.clientY);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};
};
canvas.onpointermove=e=>{
 if(drag?.id===e.pointerId){drag.x=e.clientX;drag.y=e.clientY;}
};
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 Object.assign(ball,aim(e.clientX-ball.x,e.clientY-ball.y));
 drag=null;
};
canvas.onlostpointercapture=()=>{drag=null;};
$('reset').onclick=()=>claim();
$('launch').onclick=()=>{
 const mid=gate?(gate.lo+gate.hi)/2:h*.47;
 if(gate && !gate.horizontal)claim(0,520*gate.sign,mid,h/2);
 else claim(520*(gate?.sign||1),gate?0:-147,w/2,mid);
};
$('pair').onclick=()=>{
 if(peer){
  leftId=leftId?null:id;
  send('align',{leftId});
  update();
  return;
 }
 const popup=window.open(location.href,'_blank','popup,width='+Math.floor(screen.availWidth/2)+',height='+Math.max(380,screen.availHeight-120)+',left='+Math.floor(screen.availWidth/2)+',top=0');
 if(!popup)$('hint').textContent='Allow pop-ups or open this URL in a second window';
};
$('help').onclick=()=>document.querySelector('dialog').showModal();

const stars=Array.from({length:150},()=>[Math.random(),Math.random(),Math.random()]);
function dot(x,y,r,c){
 ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
}
function field(time){
 ctx.clearRect(0,0,w,h);
 for(const [x,y,s] of stars){
  ctx.globalAlpha=.15+s*.55;
  ctx.fillStyle='#ff5b65';
  ctx.fillRect(x*w,h*(1-((y+time*.024*s)%1)*.62),s*2,s*2);
 }
 ctx.globalAlpha=1;
 document.body.classList.toggle('moving',!!peer || !!(ball?.vx || ball?.vy));
 if(gate){
  const {horizontal,sign,lo,hi}=gate;
  ctx.save();
  if(!horizontal)ctx.transform(0,1,1,0,0,0);
  const x=sign>0?(horizontal?w:h)-2:2;
  ctx.shadowColor='#ff263e';ctx.shadowBlur=25;
  for(const width of [12,6,3]){
   ctx.fillStyle=width===3?'white':'#ff0c229a';
   ctx.fillRect(x-width/2,lo,width,hi-lo);
  }
  ctx.restore();
 }
}
function orb(){
 if(!ball)return;
 const {x,y}=ball;
 if(ball.vx || ball.vy)trail.push([x,y]);
 if(trail.length>24)trail.shift();
 trail.forEach(([a,b],i)=>dot(a,b,R*i/24,'#ff18352e'));
 if(drag){
  ctx.strokeStyle='#ffb4ba';ctx.lineWidth=2;ctx.setLineDash([6,7]);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(drag.x,drag.y);ctx.stroke();ctx.setLineDash([]);
 }
 const g=ctx.createRadialGradient(x-7,y-8,2,x,y,R);
 ['#ffffff','#ffcdc2','#ff342c','#ac001c','#ffffff'].forEach((c,i)=>g.addColorStop([0,.32,.6,.9,1][i],c));
 ctx.shadowColor='#ff0018';ctx.shadowBlur=34;
 dot(x,y,R,g);ctx.shadowBlur=0;
}
let last=performance.now();
function frame(now){
 let dt=Math.min(.06,Math.max(0,(now-last)/1000));
 last=now;
 while(dt>0){step(Math.min(dt,.008));dt-=.008;}
 if(!ball)trail.shift();
 field(now/1000);
 orb();
 $('speed').textContent=ball?Math.round(Math.hypot(ball.vx,ball.vy))+' px/s':'—';
 $('hits').textContent=String(hits).padStart(2,'0');
 raf=requestAnimationFrame(frame);
}
function dispose(){
 if(closed)return;
 send('bye');
 closed=true;
 clearInterval(pulse);
 cancelAnimationFrame(raf);
 channel.close();
 removeEventListener('resize',resize);
}
resize();
ball={x:w/2,y:h*.47,vx:0,vy:0};
send('hello');
const pulse=setInterval(heartbeat,250);
addEventListener('resize',resize);
addEventListener('beforeunload',dispose);
addEventListener('pagehide',dispose);
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
raf=requestAnimationFrame(frame);
