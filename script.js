let mode='A', locationSelected='ALL', metric='business';
let charts={}, DATA=[];

const uploadPage=document.getElementById('uploadPage');
const dashboardPage=document.getElementById('dashboardPage');
const uploadStatus=document.getElementById('uploadStatus');
const dropZone=document.getElementById('dropZone');
const uploadInput=document.getElementById('excelUpload');
const dashboardInput=document.getElementById('excelUploadDashboard');

function fields(){
  if(mode==='A'&&metric==='business')return ['a_business_target','a_business_ach'];
  if(mode==='A'&&metric==='revenue')return ['a_revenue_target','a_revenue_ach'];
  if(mode==='B'&&metric==='business')return ['b_pwrm_target','b_pwrm_ach','b_connector_target','b_connector_ach'];
  return ['b_revenue_pwrm_target','b_revenue_pwrm_ach','b_revenue_connector_target','b_revenue_connector_ach'];
}
function calc(d){const f=fields();if(f.length===2)return{target:d[f[0]]||0,ach:d[f[1]]||0};return{target:(d[f[0]]||0)+(d[f[2]]||0),ach:(d[f[1]]||0)+(d[f[3]]||0)}}
function filtered(){return DATA.filter(d=>locationSelected==='ALL'||d.location===locationSelected)}
function fmt(n){return metric==='revenue'?Number(n).toFixed(3):Number(n).toLocaleString(undefined,{maximumFractionDigits:2})}
function animate(id,end,suffix=''){const el=document.getElementById(id),start=0,duration=650,t0=performance.now();function step(t){const p=Math.min((t-t0)/duration,1),v=start+(end-start)*(1-Math.pow(1-p,3));el.textContent=(typeof end==='number'?fmt(v):end)+suffix;if(p<1)requestAnimationFrame(step)}requestAnimationFrame(step)}
function sum(arr,key){return arr.reduce((s,x)=>s+(Number(x[key])||0),0)}
function isSM(d){
  const n=String(d.sm||'').trim().toLowerCase();
  return n && !n.includes('rh');
}
function populateSMs(){
 const sel=document.getElementById('smFilter');
 const current=sel.value;
 const names=[...new Set(DATA.filter(isSM).map(d=>d.sm).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 sel.innerHTML='<option value="">Select an SM</option>'+names.map(n=>`<option value="${n.replace(/"/g,'&quot;')}">${n}</option>`).join('');
 if(names.includes(current)) sel.value=current;
}
function updateSMChecker(){
 const sel=document.getElementById('smFilter');
 const name=sel.value;
 const person=DATA.filter(isSM).find(d=>d.sm===name);
 const ids=['smTarget','smAch','smBalance'];
 if(!person){ids.forEach(id=>document.getElementById(id).textContent='0');return;}
 const c=calc(person);
 document.getElementById('smTarget').textContent=fmt(c.target);
 document.getElementById('smAch').textContent=fmt(c.ach);
 document.getElementById('smBalance').textContent=fmt(Math.max(0,c.target-c.ach));
}
function refresh(){
 const rows=filtered().map(d=>({...d,...calc(d)}));
 const target=sum(rows,'target'),ach=sum(rows,'ach'),pct=target?ach/target*100:0;

 // Overall/location figures are based on the workbook's valid location rows.
 // RH- Direct is excluded during parsing, while RH summary rows remain part of
 // location totals (this makes HYD + VIZ, for example, calculate to 132 in Option A).
 animate('target',target);animate('ach',ach);animate('pct',pct,'%');animate('balance',Math.max(0,target-ach));

 // Performer ranking must contain SMs only — no RH/location-summary rows.
 const ranked=rows.filter(isSM).map(d=>({...d,pct:d.target?d.ach/d.target*100:0}))
   .sort((a,b)=>b.pct-a.pct);
 const top=ranked[0];

 document.getElementById('topName').textContent=top?top.sm:'—';
 document.getElementById('topPct').textContent=top?`${top.pct.toFixed(1)}% achieved`:'SM performance';

 // Top-performer spotlight
 const topTarget=document.getElementById('topTarget');
 const topAch=document.getElementById('topAch');
 const topBalance=document.getElementById('topBalance');
 if(top){
   topTarget.textContent=fmt(top.target);
   topAch.textContent=fmt(top.ach);
   topBalance.textContent=fmt(Math.max(0,top.target-top.ach));
 }else{
   topTarget.textContent='0';topAch.textContent='0';topBalance.textContent='0';
 }

 renderLeaderboard(ranked);
 renderLocation(rows);
 renderPerformers(ranked.slice(0,10));
 renderProgress(pct);
 updateSMChecker();
}

function renderLeaderboard(ranked){
 const medals=['🥇','🥈','🥉'];
 document.getElementById('leaderboard').innerHTML=ranked.slice(0,10).map((d,i)=>`
 <div class="leader-row">
   <div class="rank">${medals[i]||'#'+(i+1)}</div>
   <div>
     <div class="name">${d.sm}</div>
     <div class="meta">${fmt(d.ach)} / ${fmt(d.target)}</div>
     <div class="bar"><div class="fill" style="width:${Math.min(d.pct,100)}%"></div></div>
   </div>
   <div class="pct">${d.pct.toFixed(1)}%</div>
 </div>`).join('')||'<div style="padding:18px;color:#9ba7bb">No SM performance data found.</div>';
}
function destroy(name){if(charts[name])charts[name].destroy()}
function renderLocation(rows){const map={};rows.forEach(d=>{if(!map[d.location])map[d.location]={target:0,ach:0};map[d.location].target+=d.target;map[d.location].ach+=d.ach});const labels=Object.keys(map),target=labels.map(l=>map[l].target),ach=labels.map(l=>map[l].ach);destroy('loc');charts.loc=new Chart(document.getElementById('locationChart'),{type:'bar',data:{labels,datasets:[{label:'Target',data:target,backgroundColor:'rgba(247,200,67,.7)',borderRadius:6},{label:'Achievement',data:ach,backgroundColor:'rgba(54,211,153,.85)',borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#d8deea'}}},scales:{x:{ticks:{color:'#9ba7bb'},grid:{color:'rgba(255,255,255,.05)'}},y:{ticks:{color:'#9ba7bb'},grid:{color:'rgba(255,255,255,.06)'}}}}})}
function renderPerformers(ranked){destroy('perf');charts.perf=new Chart(document.getElementById('performerChart'),{type:'bar',data:{labels:ranked.map(d=>d.sm.split(' ').slice(0,2).join(' ')),datasets:[{label:'Achievement %',data:ranked.map(d=>d.pct),backgroundColor:'rgba(91,167,255,.8)',borderRadius:7}]},options:{responsive:true,maintainAspectRatio:false,indexAxis:'y',plugins:{legend:{display:false}},scales:{x:{ticks:{color:'#9ba7bb',callback:v=>v+'%'},grid:{color:'rgba(255,255,255,.06)'}},y:{ticks:{color:'#d8deea'},grid:{display:false}}}}})}
function renderProgress(pct){destroy('progress');charts.progress=new Chart(document.getElementById('progressChart'),{type:'doughnut',data:{labels:['Achieved','Balance'],datasets:[{data:[Math.min(pct,100),Math.max(0,100-pct)],backgroundColor:['rgba(54,211,153,.95)','rgba(255,255,255,.08)'],borderWidth:0,cutout:'74%'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#d8deea'}}}}})}
function rebuildLocations(){const sel=document.getElementById('locationFilter');sel.innerHTML='<option value="ALL">All Locations</option>';[...new Set(DATA.map(d=>d.location))].filter(Boolean).forEach(l=>{const o=document.createElement('option');o.value=l;o.textContent=l;sel.appendChild(o)});sel.value=locationSelected}
async function parseWorkbook(file){
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:null});
 const out=[];let loc='';const n=v=>{if(typeof v==='number')return v;const x=parseFloat(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:0};
 for(const row of rows){if(row[0]!==null&&row[0]!==undefined&&String(row[0]).trim()!=='')loc=String(row[0]).trim();if(!row[1])continue;const name=String(row[1]).trim(),low=name.toLowerCase();if(low==='sm'||low.includes('grand total')||low==='rh- direct')continue;const v=row.slice(2,17).map(n);if(v.reduce((a,b)=>a+b,0)>0)out.push({location:loc,sm:name,a_business_target:v[0],a_business_ach:v[1],a_revenue_target:v[3],a_revenue_ach:v[4],b_pwrm_target:v[6],b_pwrm_ach:v[7],b_connector_target:v[8],b_connector_ach:v[9],b_revenue_pwrm_target:v[11],b_revenue_pwrm_ach:v[12],b_revenue_connector_target:v[13],b_revenue_connector_ach:v[14]})}
 if(!out.length)throw new Error('No usable rows found');return out;
}
async function handleFile(file){
 if(!file)return;uploadStatus.textContent='Reading your workbook…';
 try{const parsed=await parseWorkbook(file);DATA=parsed;locationSelected='ALL';rebuildLocations();populateSMs();document.getElementById('currentFile').textContent=file.name;uploadPage.classList.add('hidden');dashboardPage.classList.remove('hidden');refresh();uploadStatus.textContent='';window.scrollTo(0,0)}catch(err){uploadStatus.textContent='❌ Could not read this Excel file. Please use the same Shakti workbook column layout.'}
}
uploadInput.addEventListener('change',e=>handleFile(e.target.files[0]));dashboardInput.addEventListener('change',e=>handleFile(e.target.files[0]));
dropZone.addEventListener('dragover',e=>{e.preventDefault();dropZone.classList.add('dragging')});dropZone.addEventListener('dragleave',()=>dropZone.classList.remove('dragging'));dropZone.addEventListener('drop',e=>{e.preventDefault();dropZone.classList.remove('dragging');handleFile(e.dataTransfer.files[0])});
document.getElementById('smFilter').addEventListener('change',updateSMChecker);document.getElementById('locationFilter').addEventListener('change',e=>{locationSelected=e.target.value;refresh()});document.getElementById('metricFilter').addEventListener('change',e=>{metric=e.target.value;refresh()});document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));refresh()}));
