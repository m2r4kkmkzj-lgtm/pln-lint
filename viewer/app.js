'use strict';
const by=id=>document.getElementById(id);
const svg=by('map'), ns='http://www.w3.org/2000/svg';
function el(tag,text){const n=document.createElement(tag); if(text!==undefined)n.textContent=text; return n;}
function shape(tag,attrs,text){
 const n=document.createElementNS(ns,tag); for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 if(text!==undefined)n.textContent=text;svg.append(n);return n;
}
let state={points:[],issues:[],name:'',selected:-1};
function read(text,name){
 const out={name,points:[],issues:[],selected:-1};const add=(message,index)=>out.issues.push({message,index});
 if(/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)){add('Document type and entity declarations are not supported.');return out;}
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror')){add('The XML is malformed.');return out;}
 const plan=Array.from(doc.documentElement.children).find(n=>n.localName==='FlightPlan.FlightPlan');
 if(doc.documentElement.localName!=='SimBase.Document'||!plan){add('FlightPlan.FlightPlan was not found.');return out;}
 const get=(n,k)=>Array.from(n.children).find(x=>x.localName===k)?.textContent.trim()||'';
 for(const key of ['Title','Descr','FPType','CruisingAlt','AppVersion']) if(!get(plan,key))add('Missing field: '+key);
 const version=Number(get(Array.from(plan.children).find(n=>n.localName==='AppVersion')||plan,'AppVersionMajor'));
 if(!Number.isInteger(version)||version<12)add('AppVersionMajor must be 12 or later.');
 const type=get(plan,'FPType'), alt=get(plan,'CruisingAlt');
 if(type&&!['IFR','VFR'].includes(type))add('FPType must be IFR or VFR.');
 if(alt&&(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(alt)||!Number.isFinite(Number(alt))))add('CruisingAlt is not a finite altitude.');
 const nodes=Array.from(plan.children).filter(n=>n.localName==='ATCWaypoint');
 if(nodes.length>800){add('This preview supports at most 800 waypoints.');return out;}
 if(!nodes.length)add('No ATCWaypoint entries found.');
 for(const n of nodes){
  const index=out.points.length;
  const icao=Array.from(n.children).find(x=>x.localName==='ICAO');
  const ident=icao?get(icao,'ICAOIdent'):'';
  const id=n.getAttribute('id')?.trim()||ident||'';
  const kind=get(n,'ATCWaypointType');
  const raw=get(n,'WorldPosition');
  const p=raw?PlnCore.position(raw):null;
  const needsNavdata=!raw&&Boolean(ident)&&['Airport','VOR','NDB','Intersection'].includes(kind);
  if(!id)add('Waypoint '+(index+1)+' has no name or ICAO identifier.',index);
  if(!p&&!needsNavdata)add('Waypoint '+(index+1)+' has a missing or invalid WorldPosition.',index);
  out.points.push({id:id||'(no ID)',p,needsNavdata});
 }
 return out;
}
function draw(){
 svg.replaceChildren();
 for(let x=20;x<760;x+=40)shape('line',{x1:x,x2:x,y1:0,y2:420,class:'map-grid'});
 for(let y=10;y<420;y+=40)shape('line',{x1:0,x2:760,y1:y,y2:y,class:'map-grid'});
 shape('text',{x:724,y:30,class:'north'},'↑ N');
 const known=state.points.map((w,i)=>w.p?{...w.p,i}:null).filter(Boolean);
 if(!known.length){shape('text',{x:380,y:213,'text-anchor':'middle',class:'placeholder'},'No waypoint positions to show');return;}
 const lons=PlnCore.unwrap(known.map(p=>p.lon)), ys=known.map(p=>p.lat);
 const minX=Math.min(...lons),maxX=Math.max(...lons),minY=Math.min(...ys),maxY=Math.max(...ys);
 const cos=Math.max(.08,Math.cos((minY+maxY)*Math.PI/360));
 const scale=Math.min(636/Math.max(.02,(maxX-minX)*cos),304/Math.max(.02,maxY-minY));
 const positions=known.map((p,j)=>({i:p.i,x:380+(lons[j]-(minX+maxX)/2)*cos*scale,y:210- (p.lat-(minY+maxY)/2)*scale}));
 positions.forEach((v,j)=>{const a=positions[j-1];if(a?.i+1===v.i)shape('line',{x1:a.x,y1:a.y,x2:v.x,y2:v.y,class:'route'});});
 for(const v of positions){
  const circle=shape('circle',{cx:v.x,cy:v.y,r:v.i===state.selected?9:6,class:'dot'+(v.i===state.selected?' selected':'')});
  circle.addEventListener('click',()=>select(v.i));
  if(positions.length<=16 || v.i===state.selected)shape('text',{x:v.x+9,y:v.y-8,class:'num'},String(v.i+1));
 }
}
function select(i){state.selected=i;draw();const w=state.points[i];by('detail').textContent=w.id+(w.p?' · '+w.p.lat.toFixed(5)+', '+w.p.lon.toFixed(5)+' · '+((w.p.alt===null)?'Altitude not supplied':w.p.alt+' ft'):(w.needsNavdata?' · Position requires simulator navdata.':' · No valid coordinates.'));
 for(const b of by('points').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.i===i));}
function render(){
 by('fileinfo').textContent=state.name||'Nothing uploaded.';
 const sum=state.points.reduce((a,w,i)=>a+(w.p&&state.points[i-1]?.p?PlnCore.nm(w.p,state.points[i-1].p):0),0);
 by('metrics').replaceChildren(...[state.points.length+' waypoints',sum.toFixed(1)+' NM plotted legs', state.issues.length+' findings'].map(t=>{const span=el('span',t);span.className='chip';return span;}));
 by('points').replaceChildren(...state.points.map((w,i)=>{const li=el('li'),b=el('button',w.id+(w.p?'':(w.needsNavdata?' · navdata position':' · missing position')));b.className='wp'+(w.p||w.needsNavdata?'':' bad');b.dataset.i=i;b.setAttribute('aria-pressed','false');b.onclick=()=>select(i);li.append(b);return li;}));
 by('findings').replaceChildren(...(state.issues.length?state.issues.map(f=>{const l=el('li');if(f.index!==undefined){const b=el('button',f.message);b.onclick=()=>select(f.index);l.append(b);}else l.textContent=f.message;l.className='bad';return l;}):[el('li',state.name?'No supported checks found issues.':'Load a file or sample.')]));
 by('detail').textContent='Select a waypoint to view its coordinates.';
 draw();
}
const example=fault=>'<SimBase.Document><FlightPlan.FlightPlan><Title>Chicago demo</Title><Descr>Illustrative route only</Descr><AppVersion><AppVersionMajor>12</AppVersionMajor></AppVersion><FPType>VFR</FPType><CruisingAlt>4500</CruisingAlt><ATCWaypoint id="KORD"><WorldPosition>N41° 58\' 28.80",W87° 54\' 16.20",+672</WorldPosition></ATCWaypoint><ATCWaypoint id="DEMO"><WorldPosition>'+ (fault?'bad':'N41° 44\' 15",W87° 56\' 20",+4500')+'</WorldPosition></ATCWaypoint><ATCWaypoint id="KMDW"><WorldPosition>N41° 47\' 9.60",W87° 45\' 8.40",+620</WorldPosition></ATCWaypoint></FlightPlan.FlightPlan></SimBase.Document>';
let sequence=0;
function sample(fault){sequence++;state=read(example(fault),fault?'Sample · invalid waypoint':'Sample · Chicago area');render();}
by('sample').onclick=()=>sample(false); by('fault').onclick=()=>sample(true);
async function ingest(f){if(!f)return;const seq=++sequence;try{
 const preview= f.size<=4*1024*1024?read(await f.text(),f.name):{name:f.name,points:[],issues:[{message:'File is larger than 4 MiB.'}],selected:-1};
 if(seq!==sequence)return;state=preview;
 }catch(e){if(seq!==sequence)return;state={name:f.name,points:[],issues:[{message:'The file could not be read.'}],selected:-1};}render();}
by('file').onchange=e=>ingest(e.target.files[0]);
for(const event of ['dragenter','dragover'])by('drop').addEventListener(event,e=>{e.preventDefault();by('drop').classList.add('active');});
for(const event of ['dragleave','drop'])by('drop').addEventListener(event,e=>{e.preventDefault();by('drop').classList.remove('active');if(event==='drop')ingest(e.dataTransfer.files[0]);});
sample(false);

