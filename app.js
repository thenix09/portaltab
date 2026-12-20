'use strict';
const $ = id => document.getElementById(id);
const grid = $('grid'), mini = $('mini');
const blank = '#ffffff', key = 'pixelReplay.v1';
const colors = '0b1216 425159 a0afb4 ffffff ff526e ff9056 ffd561 c1f770 138062 61f5ae 43cedf 4383ff 7654ed b08aff f67ed6 caffdf'.split(' ').map(c=>'#'+c);
const tools = [...$('tools').children];
const paths = [
 'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',
 'M3 14 15 2l7 7-12 12H9z M8 9l7 7 M10 21h12',
 'M3 12 12 3l9 9-9 9z M3 12h18 M4 2l9 9 M20 17q-4 5 0 5t0-5',
 'M4 17 15 6l3 3L7 20l-4 1z M12 4l8 8 M15 6l4-4 3 3-4 4'
];
let board = Array(256).fill(blank), undoStack = [], redoStack = [];
let tool = 'brush', stroke = null, pointer = null, last = null, cursor = 0;
let playing = false, timer, speed = 1, queue = [], position = 0;
for(let i=0;i<256;i++){
 const cell=document.createElement('i');
 cell.dataset.index=i;
 grid.append(cell);
 mini.append(document.createElement('i'));
}
function draw(i,c){
 grid.children[i].style.backgroundColor=c;
 mini.children[i].style.backgroundColor=c;
}
function render(){
 board.forEach((c,i)=>draw(i,c));
 $('count').textContent=board.filter(c=>c!==blank).length+' / 256 pixels';
 $('undo').disabled=playing || !undoStack.length;
 $('redo').disabled=playing || !redoStack.length;
 $('play').disabled=!playing && !activeActions().length;
 $('play').textContent=playing?'Stop':'Replay';
 document.querySelectorAll('.panel button,#color,#demo,#exportPNG,#clear').forEach(el=>el.disabled=playing);
 grid.setAttribute('aria-disabled',playing);
}
function save(){
 try{
  localStorage.setItem(key,JSON.stringify({board,undoStack,redoStack}));
  $('saved').textContent='Saved locally';
 }catch{
  $('saved').textContent='Save failed';
  $('info').textContent='Storage unavailable or full. Export a PNG before leaving.';
 }
}
function changed(){
 $('progress').value=0;
 $('info').textContent=activeActions().length+' actions  ·  Ctrl Z to undo  ·  Ctrl Y to redo';
 render();
 save();
}
function select(name){
 tool=name;
 tools.forEach(el=>el.setAttribute('aria-pressed',el.id===name));
}
tools.forEach((el,i)=>{
 el.insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"><path d="${paths[i]}"/></svg>`);
 el.onclick=()=>select(el.id);
});
function choose(c){
 $('color').value=c;
 $('hex').textContent=c.toUpperCase();
 [...$('palette').children].forEach((el,i)=>el.setAttribute('aria-pressed',colors[i]===c));
 if(tool!=='fill')select('brush');
}
colors.forEach(c=>{
 const el=document.createElement('button');
 el.title=c;
 el.setAttribute('aria-label','Select '+c);
 el.style.backgroundColor=c;
 el.onclick=()=>choose(c);
 $('palette').append(el);
});
$('color').oninput=e=>choose(e.target.value);
choose($('color').value);

// Each stroke remembers its first visit to every changed cell.
function paint(i,c){
 if(stroke.has(i) || board[i]===c)return;
 stroke.set(i,{i,before:board[i],after:c});
 board[i]=c;
 draw(i,c);
}
function finish(){
 pointer=last=null;
 if(!stroke)return;
 const action=[...stroke.values()];
 stroke=null;
 if(!action.length)return;
 undoStack.push(action);
 redoStack=[];
 changed();
}
function transfer(from,to,field){
 if(playing || stroke || !from.length)return;
 const action=from.pop();
 for(const edit of action) board[edit.i]=edit[field];
 to.push(action);
 changed();
}
$('undo').onclick=()=>transfer(undoStack,redoStack,'before');
$('redo').onclick=()=>transfer(redoStack,undoStack,'after');
function flood(start,c){
 const old=board[start], pending=[start];
 if(old===c)return;
 while(pending.length){
  const i=pending.pop();
  if(board[i]!==old)continue;
  paint(i,c);
  if(i%16)pending.push(i-1);
  if(i%16<15)pending.push(i+1);
  pending.push(i-16,i+16);
 }
}
function begin(i){
 if(tool==='pick'){choose(board[i]);return;}
 stroke=new Map();
 if(tool==='fill'){flood(i,$('color').value);finish();return;}
 last=i;
 paint(i,strokeColor);
}
let strokeColor;
function start(i){
 strokeColor=tool==='erase'?blank:$('color').value;
 begin(i);
}
function point(e){
 const r=grid.getBoundingClientRect();
 const x=Math.floor((e.clientX-r.left)*16/r.width),y=Math.floor((e.clientY-r.top)*16/r.height);
 return x<0 || y<0 || x>15 || y>15 ? null : y*16+x;
}
function trace(i){
 if(i!==null){
  const a=last??i, x=a%16,y=a>>4, dx=i%16-x,dy=(i>>4)-y;
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy));
  for(let j=1;j<=steps;j++)paint(Math.round(y+dy*j/steps)*16+Math.round(x+dx*j/steps),strokeColor);
 }
 last=i;
}
function locate(i){
 grid.children[cursor].classList.remove('cursor');
 cursor=i;
 grid.children[i].classList.add('cursor');
 $('coord').textContent='X '+(i%16+1)+'  Y '+((i>>4)+1);
}
grid.onpointerdown=e=>{
 if(playing || stroke || e.button!==0 || !e.isPrimary)return;
 const i=Number(e.target.dataset.index);
 if(!Number.isInteger(i))return;
 locate(i);
 start(i);
 if(stroke){pointer=e.pointerId;grid.setPointerCapture(pointer);}
};
grid.onpointermove=e=>{
 if(playing)return;
 const i=point(e);
 if(i!==null)locate(i);
 if(e.pointerId===pointer){
  if(!(e.buttons&1))finish();
  else trace(i);
 }
};
grid.onpointerup=e=>{if(e.pointerId===pointer){trace(point(e));finish();}};
grid.onpointercancel=grid.onlostpointercapture=e=>{if(e.pointerId===pointer)finish();};
window.addEventListener('blur',finish);
window.addEventListener('pagehide',finish);
document.onkeydown=e=>{
 if(playing || stroke || document.querySelector('dialog').open)return;
 const k=e.key.toLowerCase();
 if(e.ctrlKey || e.metaKey){
  if(['z','y'].includes(k)){e.preventDefault();$(k==='y'||e.shiftKey?'redo':'undo').click();}
  return;
 }
 if(e.target!==grid)return;
 const delta={arrowleft:cursor%16?-1:0,arrowright:cursor%16===15?0:1,arrowup:-16,arrowdown:16};
 if(Object.hasOwn(delta,k)){e.preventDefault();locate(Math.min(255,Math.max(0,cursor+delta[k])));}
 if(k===' ' || k==='enter'){e.preventDefault();start(cursor);finish();}
};
$('lines').onclick=()=>$('lines').setAttribute('aria-pressed',!grid.classList.toggle('plain'));
$('clear').onclick=()=>{
 if(playing || stroke)return;
 stroke=new Map();
 board.forEach((_,i)=>paint(i,blank));
 if(stroke.size)stroke.values().next().value.clear=true;
 finish();
};
function stop(){
 clearTimeout(timer);
 playing=false;
 render();
 $('info').textContent=position===queue.length?'Replay complete':'Replay stopped · Artwork restored';
}
function tick(){
 const edit=queue[position++];
 draw(edit.i,edit.after);
 $('progress').value=position;
 $('count').textContent=position+' / '+queue.length+' edits';
 if(position===queue.length)stop();
 else timer=setTimeout(tick,65/speed);
}
// Clear is undoable but starts a fresh time-lapse.
function activeActions(){
 let start=undoStack.length;
 while(start && !undoStack[start-1][0].clear)start--;
 return undoStack.slice(start);
}
function replay(){
 if(playing){stop();return;}
 if(stroke || !undoStack.length)return;
 queue=activeActions().flat();
 if(!queue.length)return;
 position=0;
 playing=true;
 render();
 board.forEach((_,i)=>draw(i,blank));
 $('progress').max=queue.length;
 $('progress').value=0;
 $('info').textContent='Replaying · Editing locked until playback ends';
 timer=setTimeout(tick,65/speed);
}
$('play').onclick=replay;
function setSpeed(n){
 speed=n;
 for(const btn of $('speeds').children)btn.setAttribute('aria-pressed',parseInt(btn.textContent)===n);
 if(playing){clearTimeout(timer);timer=setTimeout(tick,65/speed);}
}
for(const btn of $('speeds').children)btn.onclick=()=>setSpeed(parseInt(btn.textContent));
setSpeed(1);
$('exportPNG').onclick=()=>{
 const image=document.createElement('canvas');
 image.width=image.height=512;
 const ctx=image.getContext('2d');
 board.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(i%16*32,(i>>4)*32,32,32);});
 const link=document.createElement('a');
 link.download='PixelReplay.png';
 link.href=image.toDataURL();
 link.click();
};
const sprite=[
'................',
'..gg........gg..',
'..glg......glg..',
'..gprggggggrpg..',
'..gprllllllrpg..',
'.ggllggggggllgg.',
'.glgggggggggglg.',
'.gg..........gg.',
'.gg..l....l..gg.',
'.gg..g....g..gg.',
'.sgpp......ppgs.',
'..sggggggggggs..',
'...ssssssssss...',
'....grrrrrrg....',
'...sgggssgggs...',
'................'
].join('');
function sample(){
 if(playing || stroke)return;
 const map={'.':colors[0],g:colors[9],l:colors[15],r:colors[8],s:'#095243',p:colors[4]};
 stroke=new Map();
 // Reveal the sprite first, then paint the background.
 for(const sky of [false,true]){
  [...sprite].forEach((s,i)=>{if((s==='.')===sky)paint(i,map[s]);});
 }
 finish();
}
$('demo').onclick=sample;
locate(0);
let restored=false;
try{
 const data=JSON.parse(localStorage.getItem(key));
 if(data?.board?.length===256 && Array.isArray(data.undoStack) && Array.isArray(data.redoStack)){
  ({board,undoStack,redoStack}=data);
  restored=true;
 }
}catch{}
if(restored)changed();
else{
 sample();
 $('info').textContent='Try Replay to watch the sample, or Clear board to start drawing.';
}

const icons={
 exportPNG:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
 help:'M2 5h20v14H2z M6 9h.1 M10 9h.1 M14 9h.1 M18 9h.1 M6 12h.1 M10 12h.1 M14 12h.1 M18 12h.1 M8 15h8',
 undo:'M9 5 3 11l6 6 M3 11h12q6 0 6 7',
 redo:'M15 5l6 6-6 6 M21 11H9q-6 0-6 7',
 clear:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 lines:'M3 3h18v18H3z M3 9h18 M3 15h18 M9 3v18 M15 3v18',
 demo:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3 M19 2v6 M16 5h6'
};
for(const [id,d] of Object.entries(icons)){
 $(id).insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`);
}
$('help').onclick=()=>document.querySelector('dialog').showModal();
