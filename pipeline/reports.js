// Reports tab (step RT). Data: report-data-index.json lists the reports; each report is its own file, fetched only when opened.
// His answers live in the page database: findings/<report>-<finding id>. Format: REPORT-DATA.md.
"use strict";
const Reports=(()=>{
 const SEV={before:["Before testers","#b3261e"],later:["Later","#9a6b14"]};
 const DEC={approve:"Approve",hold:"Hold",question:"Question"};
 const R={index:null,cache:{},id:"",other:"",tab:"summary",f:{},q:"",sort:"sev",open:{},who:0,jsort:"job",jdir:1,claude:false,answers:{},drafts:{},timers:{},started:false,err:""};
 const box=()=>$("reports");
 const sev=f=>SEV[f.severity]?SEV[f.severity][0]:(f.severity||"Other");
 const docId=(rep,f)=>(rep+"-"+f.id).replace(/[^\w.-]/g,"_");
 const ans=f=>R.answers[docId(R.id,f)]||{};
 const decName=f=>DEC[ans(f).decision]||"Not decided";
 const FACETS={severity:["Severity",sev],area:["Area",f=>f.area||"Other"],kind:["Kind",f=>f.kind||"Other"],size:["Size",f=>f.size||"?"],decision:["Your answer",decName]};
 const cur=()=>R.cache[R.id];
 const entry=id=>(R.index||[]).find(r=>r.id===id);
 const load=async id=>{const e=entry(id);if(!e||!e.file)return null;if(!R.cache[id])R.cache[id]=await getJson(e.file);return R.cache[id]};
 async function start(){
  if(R.started)return;R.started=true;box().innerHTML='<div class="card">Loading…</div>';
  try{R.index=(await getJson("report-data-index.json")).reports;const first=R.index.find(r=>r.file&&!r.sample)||R.index.find(r=>r.file);if(first)await pick(first.id);else render()}
  catch(e){R.started=false;box().innerHTML='<div class="card">Couldn\'t load the reports. Tap another tab, then Reports again.</div>'}
 }
 async function pick(id){
  R.id=id;R.other="";R.f={};R.q="";R.open={};R.who=0;R.claude=false;R.err="";R.tab="summary";
  try{await load(id)}catch(e){R.err="Couldn't load that report. Pick it again."}
  render();
 }
 async function compareWith(id){R.other=id;R.err="";try{if(id)await load(id)}catch(e){R.other="";R.err="Couldn't load the second report."}render()}
 // fixed / still open / new, matched by finding key. A finding the newer report never mentions is "not re-checked", not "fixed".
 function compare(a,b){
  const [old,nw]=String(a.date)<=String(b.date)?[a,b]:[b,a];const key=f=>f.key||f.id;const m=new Map(nw.findings.map(f=>[key(f),f]));const was=new Set(old.findings.map(key));
  const out={old,nw,fixed:[],open:[],fresh:[],unchecked:[]};
  old.findings.forEach(f=>{const n=m.get(key(f));if(!n)out.unchecked.push(f);else(n.result==="fixed"?out.fixed:out.open).push(n)});
  nw.findings.forEach(f=>{if(!was.has(key(f))&&f.result!=="fixed")out.fresh.push(f)});
  return out;
 }
 const opts=(sel,skip)=>(R.index||[]).filter(r=>r.id!==skip).map(r=>`<option value="${esc(r.id)}"${r.id===sel?" selected":""}${r.file?"":" disabled"}>${esc(r.title)}${r.file?"":" (not run yet)"}</option>`).join("");
 function render(){
  const d=cur();
  let h=`<div class="card"><label class="small" for="rpick">Report</label><select id="rpick">${opts(R.id)}</select><label class="small" for="rcmp">Compare with</label><select id="rcmp"><option value="">Nothing</option>${opts(R.other,R.id)}</select></div>`;
  if(R.err)h+=`<div class="card">${esc(R.err)}</div>`;
  if(d){
   if(d.sample)h+=`<div class="card sample"><b>SAMPLE REPORT</b>: made-up findings to try the page. Nothing here is real.</div>`;
   if(R.other&&R.cache[R.other])h+=compareHtml(compare(d,R.cache[R.other]));
   const tabs=[["summary","Summary"],["findings",`Findings (${d.findings.length})`],["charts","Charts"],...(d.sims?[["sims","Sims"]]:[])]; 
   h+=`<div class="stabs">${tabs.map(t=>`<button type="button" data-rt="${t[0]}" class="${R.tab===t[0]?"on":""}">${t[1]}</button>`).join("")}</div><div id="rbody"></div><div class="card" id="rclaude"></div>`;
  }
  box().innerHTML=h;
  $("rpick").onchange=e=>pick(e.target.value);$("rcmp").onchange=e=>compareWith(e.target.value);
  box().querySelectorAll("[data-rt]").forEach(b=>b.onclick=()=>{R.tab=b.dataset.rt;render()});
  if(d){body();claudeBox(d)}
 }
 function compareHtml(c){
  const g=(name,list,col)=>`<details class="step"><summary><b style="color:${col}">${list.length}</b> <b>${name}</b></summary><div style="padding:0 14px 8px">${list.length?"<ul>"+list.map(f=>`<li>${esc(f.title)} <span class="small">(${esc(sev(f))})</span></li>`).join("")+"</ul>":'<span class="small">None</span>'}</div></details>`;
  return `<div class="card" id="rcompare"><b>${esc(c.old.title)} → ${esc(c.nw.title)}</b>${g("Fixed",c.fixed,"var(--ok)")}${g("Still open",c.open,"var(--now)")}${g("New",c.fresh,"var(--test)")}${c.unchecked.length?g("Not re-checked",c.unchecked,"var(--muted)"):""}</div>`;
 }
 function body(){
  const d=cur();const b=$("rbody");
  if(R.tab==="summary")b.innerHTML=summary(d);
  else if(R.tab==="charts")b.innerHTML=Object.keys(FACETS).map(k=>chart(d,k)).join("")+(d.charts||[]).map(c=>`<div class="card"><b>${esc(c.title)}</b>${bars(c.bars.map(x=>({label:x.label,n:x.n})))}</div>`).join("");
  else if(R.tab==="sims")b.innerHTML=sims(d.sims);
  else findings(d,b);
  b.querySelectorAll("[data-bar]").forEach(x=>x.onclick=()=>{const[k,v]=JSON.parse(x.dataset.bar);R.f={[k]:v};R.q="";R.tab="findings";render();$("rbody").scrollIntoView()});
  b.querySelectorAll("[data-who]").forEach(x=>x.onclick=()=>{R.who=+x.dataset.who;body()});
  b.querySelectorAll("[data-jsort]").forEach(x=>x.onclick=()=>{const k=x.dataset.jsort;R.jdir=R.jsort===k?-R.jdir:(k==="job"?1:-1);R.jsort=k;body()});
 }
 // "For Claude": the raw JSON and copy buttons, folded away so the page stays business-readable.
 function claudeBox(d){
  const c=$("rclaude");if(!c)return;
  c.innerHTML=`<button type="button" class="btn alt" id="rcl" aria-expanded="${R.claude}">For Claude ${R.claude?"▲":"▼"}</button>${R.claude?`<div style="height:8px"></div><button type="button" class="copy" data-raw="mine">Copy my answers</button><div style="height:8px"></div><button type="button" class="copy" data-raw="all">Copy report data</button><pre class="raw">${esc(JSON.stringify(d,null,1))}</pre>`:""}`;
  $("rcl").onclick=()=>{R.claude=!R.claude;claudeBox(d)};
  c.querySelectorAll("[data-raw]").forEach(x=>x.onclick=async()=>{const t=x.dataset.raw==="all"?JSON.stringify(d):d.findings.map(f=>`${f.id} ${f.title}: ${decName(f)}${ans(f).note?" · "+ans(f).note:""}`).join("\n");try{await navigator.clipboard.writeText(t);x.textContent="Copied ✓"}catch(e){x.textContent="Couldn't copy"}});
 }
 function summary(d){
  const s=d.summary||{};const n=k=>d.findings.filter(f=>f.severity===k).length;const todo=d.findings.filter(f=>!ans(f).decision&&f.result!=="fixed").length;
  const jump=(k,v,num,label)=>`<button type="button" class="tile" data-bar="${esc(JSON.stringify([k,v]))}"><b>${num}</b><span class="small">${label}</span></button>`;
  return `<div class="card verdict"><div class="small">VERDICT · ${esc(d.date)}</div><div class="big">${esc(s.verdict||"")}</div>${(s.points||[]).length?"<ul>"+s.points.map(p=>`<li>${esc(p)}</li>`).join("")+"</ul>":""}</div>
  <div class="tiles">${jump("severity","Before testers",n("before"),"before testers")}${jump("severity","Later",n("later"),"later")}${jump("decision","Not decided",todo,"waiting on your answer")}${jump("decision","Approve",d.findings.filter(f=>ans(f).decision==="approve").length,"approved")}</div>`+
  (d.tables||[]).map(t=>`<div class="card scroll"><b>${esc(t.title)}</b><table class="rtab"><tr>${t.cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr>${t.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`).join("");
 }
 function bars(list,key){
  const max=Math.max(1,...list.map(x=>x.n));
  return list.map(x=>{const inner=`<span class="bl">${esc(x.label)}</span><span class="bt"><i style="width:${100*x.n/max}%;${x.color?"background:"+x.color:""}"></i></span><b>${x.n}</b>`;
   return key?`<button type="button" class="hbar" data-bar="${esc(JSON.stringify([key,x.label]))}">${inner}</button>`:`<div class="hbar">${inner}</div>`}).join("");
 }
 function chart(d,k){
  const c={};d.findings.forEach(f=>{const v=FACETS[k][1](f);c[v]=(c[v]||0)+1});
  const col=v=>k==="severity"?(Object.values(SEV).find(s=>s[0]===v)||[])[1]:"";
  return `<div class="card" data-chart="${k}"><b>By ${FACETS[k][0].toLowerCase()}</b> <span class="small">tap a bar to see those findings</span>${bars(Object.keys(c).sort((a,b)=>c[b]-c[a]).map(v=>({label:v,n:c[v],color:col(v)})),k)}</div>`;
 }
 function shown(d){
  const q=R.q.trim().toLowerCase();
  const list=d.findings.filter(f=>Object.entries(R.f).every(([k,v])=>!v||FACETS[k][1](f)===v)&&(!q||[f.id,f.title,f.what,f.fix,f.area,ans(f).note].join(" ").toLowerCase().includes(q)));
  const sz={L:0,M:1,S:2},sv={before:0,later:1};const by={sev:(a,b)=>(sv[a.severity]??2)-(sv[b.severity]??2),area:(a,b)=>String(a.area).localeCompare(String(b.area)),size:(a,b)=>(sz[a.size]??3)-(sz[b.size]??3),todo:(a,b)=>!!ans(a).decision-!!ans(b).decision};
  return list.sort(by[R.sort]);
 }
 function findings(d,b){
  const sel=k=>{const vals=k==="decision"?["Not decided",...Object.values(DEC)]:[...new Set(d.findings.map(FACETS[k][1]))].sort();return `<select data-f="${k}" aria-label="${FACETS[k][0]}"><option value="">${FACETS[k][0]}: all</option>${vals.map(v=>`<option${R.f[k]===v?" selected":""}>${esc(v)}</option>`).join("")}</select>`};
  b.innerHTML=`<div class="card"><input type="text" id="rq" placeholder="Search findings" autocomplete="off" value="${esc(R.q)}"><div class="fgrid">${Object.keys(FACETS).map(sel).join("")}<select id="rsort" aria-label="Sort">${[["sev","Sort: severity"],["todo","Sort: not decided first"],["area","Sort: area"],["size","Sort: size"]].map(o=>`<option value="${o[0]}"${R.sort===o[0]?" selected":""}>${o[1]}</option>`).join("")}</select></div><div class="row"><span class="small" id="rcnt"></span><button type="button" class="btn alt" id="rclear">Clear filters</button></div></div><div id="rlist"></div>`;
  $("rq").oninput=e=>{R.q=e.target.value;list(d)};
  b.querySelectorAll("[data-f]").forEach(s=>s.onchange=()=>{R.f[s.dataset.f]=s.value;list(d)});
  $("rsort").onchange=e=>{R.sort=e.target.value;list(d)};
  $("rclear").onclick=()=>{R.f={};R.q="";body()};
  list(d);
 }
 function list(d){
  const l=shown(d);$("rcnt").textContent=`Showing ${l.length} of ${d.findings.length}`;
  $("rlist").innerHTML=l.map(f=>{const a=ans(f),id=docId(R.id,f);
   return `<details class="step" data-fid="${esc(id)}"${R.open[id]?" open":""}><summary><span class="chip" style="background:${(SEV[f.severity]||[0,"#8a8a8a"])[1]}">${esc(sev(f))}</span><span class="chip ${esc(f.size)}">${esc(f.size)}</span><span class="chip dec ${esc(a.decision||"none")}">${esc(decName(f))}</span><div class="st-name">${esc(f.title)}</div><div class="small">${esc(f.id)} · ${esc(f.area)}${f.result==="fixed"?" · ✓ fixed":""}</div></summary>
   <div class="item"><b>What happened</b><div class="c">${esc(f.what)}</div><b>${f.change==="see"?"Fix plan":"Fix (numbers or logic only, nothing looks different)"}</b><div class="c">${esc(f.plain||f.fix)}</div>${f.change==="see"?pics(f):""}<div class="a">${[f.model,f.est?f.est+" weekly points":"",f.saved_data?"CHANGES SAVED DATA":""].filter(Boolean).map(esc).join(" · ")}</div></div>
   ${(f.demo||[]).length?`<div class="item tryb"><b>👀 See it yourself</b> <a href="https://waddelljmw.github.io/CoinShelfTest/?demo" target="_blank" rel="noopener">open ?demo</a><ol>${f.demo.map(t=>`<li>${esc(t)}</li>`).join("")}</ol></div>`:""}
   <div class="item"><div class="row dbtns">${Object.entries(DEC).map(([k,v])=>`<button type="button" class="btn ${a.decision===k?"on":"alt"}" data-dec="${k}" aria-pressed="${a.decision===k}">${v}</button>`).join("")}</div><textarea placeholder="Your note" aria-label="Your note">${esc(id in R.drafts?R.drafts[id]:a.note||"")}</textarea><div class="small saved"></div>${a.reply?`<div class="reply"><b>Claude:</b> ${esc(a.reply)}</div>`:""}</div></details>`}).join("")||'<div class="card">No findings match. Tap Clear filters.</div>';
  $("rlist").querySelectorAll("details").forEach(el=>{
   const id=el.dataset.fid,f=l.find(x=>docId(R.id,x)===id),rep=R.id,t=el.querySelector("textarea"),say=s=>{el.querySelector(".saved").textContent=s};
   el.ontoggle=()=>{R.open[id]=el.open};
   // seen:false tells the next chat there is something new to read.
   const put=async patch=>{const next={...(R.answers[id]||{}),report:rep,finding:f.id,title:f.title,...patch,at:Date.now(),seen:false};
    if(!DB){say("Saving is off in this view.");return false}
    try{await DB.doc("findings/"+id).set(next);R.answers[id]=next;say("Saved ✓");return true}catch(e){say("Couldn't save. Try again.");return false}};
   el.querySelectorAll("[data-dec]").forEach(b=>b.onclick=async()=>{const v=ans(f).decision===b.dataset.dec?"":b.dataset.dec;if(await put({decision:v,note:t.value})){delete R.drafts[id];paint(el,f)}});
   const saveNote=async()=>{clearTimeout(R.timers[id]);if(!(id in R.drafts))return;const v=R.drafts[id];if(await put({note:v})&&R.drafts[id]===v)delete R.drafts[id]};
   t.oninput=()=>{R.drafts[id]=t.value;say("");clearTimeout(R.timers[id]);R.timers[id]=setTimeout(saveNote,800)};
   t.onblur=saveNote;
  });
 }
 function paint(el,f){
  const a=ans(f);const c=el.querySelector(".chip.dec");c.className="chip dec "+(a.decision||"none");c.textContent=decName(f);
  el.querySelectorAll("[data-dec]").forEach(b=>{const on=a.decision===b.dataset.dec;b.className="btn "+(on?"on":"alt");b.setAttribute("aria-pressed",on)});
 }

 // BEFORE = a real screenshot file in pipeline/shots/, AFTER = a small sketch drawn from f.after.sketch (no code, no real screenshot).
 const COLORS={green:"var(--ok)",red:"#b3261e",gold:"var(--gold)",blue:"#2f5d8a",grey:"#6f6f6f"};
 function sketch(sk){
  const rows=(sk.rows||[]).map(r=>{const k=r.kind||"text",mk=r.mark?" mk":"",tag=r.mark?'<i class="newtag">changed</i>':"";
   if(k==="button")return `<div class="sk b${mk}" style="background:${COLORS[r.color]||COLORS.blue}">${esc(r.label)}${tag}</div>`;
   if(k==="dropdown")return `<div class="sk d${mk}">${esc(r.label)} <span>▾</span>${tag}</div>`;
   if(k==="row")return `<div class="sk r${mk}">${esc(r.label)}${tag}</div>`;
   return `<div class="sk t${mk}">${esc(r.label)}${tag}</div>`}).join("");
  return `<div class="phone"><div class="ph-title">${esc(sk.title||"")}</div>${rows}</div>`;
 }
 function pics(f){
  const b=f.before||{},a=f.after||{};
  const shot=b.img?`<img src="${esc(b.img)}" alt="${esc(b.caption||"Screenshot of the screen today")}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'small',textContent:'Screenshot not attached yet'}))">`:'<div class="small">Screenshot not attached yet</div>';
  return `<div class="ba"><div><b class="bl2">BEFORE</b> <span class="small">real screenshot</span>${shot}${b.caption?`<div class="small">${esc(b.caption)}</div>`:""}</div><div><b class="al2">AFTER</b> <span class="small">sketch</span>${a.sketch?sketch(a.sketch):'<div class="small">Sketch not drawn yet</div>'}${a.caption?`<div class="small">${esc(a.caption)}</div>`:""}</div></div>`;
 }
 // One row per job. Taps and minutes: the worst any tester had. Colour: worst result in the stuck grid.
 const LIGHT=[["Green","g0"],["Yellow","g1"],["Red","g2"]];
 function jobs(s){
  return s.tasks.map((task,j)=>{
   const vals=s.testers.map(t=>(t.grid||[])[j]).filter(v=>v===0||v===1||v===2);
   const st=s.testers.flatMap(t=>(t.story||[]).filter(x=>x.task===task));
   const max=k=>{const v=st.map(x=>x[k]).filter(x=>typeof x==="number");return v.length?Math.max(...v):null};
   return{task,light:vals.length?Math.max(...vals):null,taps:max("taps"),minutes:max("minutes")};
  });
 }
 function jobTable(s){
  const k=R.jsort,dir=R.jdir,key={job:j=>j.task.toLowerCase(),taps:j=>j.taps,minutes:j=>j.minutes,light:j=>j.light};
  const rows=jobs(s).sort((a,b)=>{const x=key[k](a),y=key[k](b);if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return(x<y?-1:x>y?1:0)*dir});
  const th=(id,n)=>`<th><button type="button" class="btn alt" data-jsort="${id}">${n}${R.jsort===id?(R.jdir===1?" ▲":" ▼"):""}</button></th>`;
  return `<div class="card scroll"><b>Jobs</b> <span class="small">worst result of any tester · tap a heading to sort</span><table class="rtab jobs"><tr>${th("job","Job")}${th("taps","Taps")}${th("minutes","Minutes")}${th("light","Result")}</tr>${rows.map(j=>`<tr><td>${esc(j.task)}</td><td>${j.taps==null?"–":esc(j.taps)}</td><td>${j.minutes==null?"–":esc(j.minutes)}</td><td class="${j.light==null?"":LIGHT[j.light][1]}">${j.light==null?"Not tried":"● "+LIGHT[j.light][0]}</td></tr>`).join("")}</table><div class="small">Minutes = how long a person would take at a normal pace, not how long the sim took.</div></div>`;
 }
 const STUCK=[["✓","fine"],["~","slow"],["✗","stuck"]];
 function sims(s){
  const w=s.testers[R.who]||s.testers[0];
  const counts=k=>{const c={};s.testers.forEach(t=>((t.fields||{})[k]||[]).forEach(x=>{c[x]=(c[x]||0)+1}));return Object.keys(c).sort((a,b)=>c[b]-c[a]).map(x=>({label:x,n:c[x]}))};
  return jobTable(s)+`<div class="card scroll"><b>Stuck grid</b><div class="small">✓ fine · ~ slow · ✗ stuck · blank = didn't try</div><table class="rtab grid"><tr><th></th>${s.testers.map((t,i)=>`<th><button type="button" class="btn alt" data-who="${i}">${esc(t.name)}</button></th>`).join("")}</tr>${s.tasks.map((task,j)=>`<tr><td>${esc(task)}</td>${s.testers.map(t=>{const v=(t.grid||[])[j];return STUCK[v]?`<td class="g${v}" title="${STUCK[v][1]}">${STUCK[v][0]}</td>`:"<td></td>"}).join("")}</tr>`).join("")}</table></div>
  <div class="card"><b>Step by step</b><div class="row">${s.testers.map((t,i)=>`<button type="button" class="btn ${t===w?"on":"alt"}" data-who="${i}">${esc(t.name)}</button>`).join("")}</div>${(w.story||[]).map((x,i)=>`<div class="item story"><b>${i+1}. ${esc(x.task)}</b>${x.taps!=null?` <span class="small">${esc(x.taps)} taps</span>`:""}${x.minutes!=null?` <span class="small">· about ${esc(x.minutes)} min at human pace</span>`:""}${(x.path||[]).length?`<div class="path"><span class="small">Tap path</span><ol>${x.path.map(t=>`<li>${esc(t)}</li>`).join("")}</ol></div>`:""}<div class="exp"><span class="small">Expected</span><br>${esc(x.expected)}</div><div class="hap g${STUCK[x.stuck]?x.stuck:0}"><span class="small">Happened</span><br>${esc(x.happened)}</div></div>`).join("")}</div>`+
  [["filled","Fields filled"],["skipped","Fields skipped"],["wished","Fields wished for"]].map(([k,n])=>{const c=counts(k);return c.length?`<div class="card"><b>${n}</b> <span class="small">number of testers</span>${bars(c)}</div>`:""}).join("");
 }
 // Called when saved answers arrive. Never rebuild the list under a note being typed.
 function setAnswers(a){
  R.answers=Object.fromEntries(a.map(({id,...x})=>[id,x]));
  if(!R.started||!cur())return;
  const busy=document.activeElement&&box().contains(document.activeElement)&&/TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName);
  if(!busy)body();
 }
 return{start,setAnswers,compare};
})();
