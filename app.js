const games=[
 {id:"all",name:"All games",icon:"🎮"},{id:"fortnite",name:"Fortnite",icon:"🪂"},{id:"madden",name:"Madden / MUT",icon:"🏈"},{id:"jwtg",name:"JWTG",icon:"🦖"},{id:"nintendo",name:"Nintendo",icon:"🍄"},{id:"pokemon",name:"Pokémon",icon:"⚡"},{id:"pokemongo",name:"Pokémon GO",icon:"🌍"}
];
let stories=[],selected="all",filter="all",isLoading=false,refreshQueued=false,lastNewsUpdatedAt=null,newStoryIds=new Set(),sourceStatuses=[];
const seen=new Set(JSON.parse(localStorage.getItem("gp-seen")||"[]").map(String));
const nav=document.querySelector("#gameNav"),feed=document.querySelector("#feed");
const escapeHtml=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderNav(){nav.innerHTML=games.map(g=>`<button class="game ${selected===g.id?"active":""}" data-game="${g.id}"><span class="game-icon">${g.icon}</span>${g.name}</button>`).join("");}
function renderSourceHealth(){
 const summary=document.querySelector("#sourceSummary"),list=document.querySelector("#sourceList");
 if(!sourceStatuses.length){summary.textContent="Source status unavailable — check the news connection.";list.innerHTML="";return;}
 const healthy=sourceStatuses.filter(s=>s.ok).length,total=sourceStatuses.length,hypex=sourceStatuses.find(s=>s.name==="HYPEX");
 summary.textContent=`${healthy} of ${total} sources working${hypex?` · HYPEX ${hypex.ok?"working":"has an issue"}`:""}`;
 list.innerHTML=sourceStatuses.map(s=>`<div class="source-row"><span class="source-dot ${s.ok?"good":"bad"}"></span><span class="source-name">${escapeHtml(s.name)}</span><span class="source-state ${s.ok?"good":"bad"}">${s.ok?"Working":escapeHtml(s.error||"Issue")}</span></div>`).join("");
}
function filteredStories(){return stories.filter(s=>(selected==="all"||s.games?.includes(selected))&&(filter==="all"||(filter==="unread"&&!seen.has(String(s.id)))||(filter==="important"&&s.mustKnow)||(filter==="leaks"&&(s.source||"").trim().toLowerCase()==="hypex")));}
function niceDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?"Recently":d.toLocaleDateString(undefined,{month:"short",day:"numeric"});}
function render(){
 renderNav();document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter));
 const visible=filteredStories();const unreadCount=stories.filter(s=>!seen.has(String(s.id))).length;
 document.querySelector("#caughtCount").textContent=unreadCount;
 document.querySelector("#caughtLabel").textContent=unreadCount===0?"You're all caught up!":"unread stories";
 document.querySelector("#markAllSeen").hidden=unreadCount===0;
 document.querySelector("#feedTitle").textContent=selected==="all"?"Latest updates":games.find(g=>g.id===selected)?.name+" updates";
 document.querySelector("#storyCount").textContent=isLoading?"Checking sources…":`${visible.length} live stories`;
 document.querySelector("#caught").classList.toggle("caught-up",unreadCount===0);
 document.querySelector("#recapTitle").textContent=unreadCount===0?"You're all caught up!":unreadCount+" stories left to catch up";
 document.querySelector("#recapText").textContent=unreadCount===0?"You've seen every story in your current news feed. New updates will appear here as they arrive.":"Your unread stories are waiting below. Mark each one seen, or clear the unread list in one tap.";
 feed.innerHTML=(visible.length?visible.map(s=>`<article class="story ${seen.has(String(s.id))?"":"unread"}"><div class="story-icon">${games.find(g=>g.id===s.games?.[0])?.icon||"🎮"}</div><div class="story-content"><div class="story-top"><span class="category">${escapeHtml(s.source||"Gaming news")}</span><span class="level">${s.isLeak?"Unconfirmed leak":s.isHypex?"HYPEX post":s.official?"Official source":newStoryIds.has(String(s.id))?"Added recently":"News"}</span></div><h3>${seen.has(String(s.id))?"":"<span class='unread-badge'>Unread</span>"}<a data-story-link="${escapeHtml(s.id)}" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a></h3><p>${escapeHtml(s.summary||"Open the original article for details.")}</p><div class="story-bottom"><span>${niceDate(s.date)} · ${s.official?"Official":"Reported"}</span><button data-seen="${escapeHtml(s.id)}">${seen.has(String(s.id))?"✓ Seen · Mark unread":"Mark seen"}</button></div></div></article>`).join(""):`<div class="empty">${filter==="unread"&&unreadCount===0?"You’re all caught up! No unread stories.":isLoading?"Connecting to news sources…":"No live stories in this game/filter yet. Try All news or refresh."}</div>`);
}
async function loadNews(manual=false){
 if(isLoading){if(manual){refreshQueued=true;const button=document.querySelector("#refreshBtn");button.disabled=true;button.textContent="Refresh queued…";}return;}
 isLoading=true;
 const refreshButton=document.querySelector("#refreshBtn");
 if(manual){
  refreshButton.disabled=true;
  refreshButton.textContent="Checking…";
  document.querySelector("#lastUpdated").textContent="Checking the latest published news…";
 }
 render();
 try{
  const response=await fetch("./news.json?refresh="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("News endpoint returned "+response.status);
  const data=await response.json();
  sourceStatuses=data.sourceStatus||[];renderSourceHealth();
  const previousNewsUpdatedAt=lastNewsUpdatedAt;
  lastNewsUpdatedAt=data.collectedAt||data.updatedAt||null;
  newStoryIds=new Set((data.newStoryIds||[]).map(String));
  stories=(data.stories||[]).map(s=>({...s,mustKnow:/update|event|deadline|season|patch|available|launch|release|maintenance|community day|raid|title update/i.test(s.title+" "+s.summary),isHypex:Boolean(s.isHypex),isLeak:Boolean(s.isLeak)}));
  const ok=(data.sourceStatus||[]).filter(s=>s.ok).length,total=(data.sourceStatus||[]).length;
  const hypexOk=(data.sourceStatus||[]).find(s=>s.name==="HYPEX")?.ok;
  const newsTime=new Date(data.collectedAt||data.updatedAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
  const sourceNote=ok+"/"+total+" sources · HYPEX "+(hypexOk?"working":"unavailable")+" · "+newStoryIds.size+" added in last 24h";
  if(manual){
   document.querySelector("#lastUpdated").textContent=previousNewsUpdatedAt===lastNewsUpdatedAt?"No newer collection yet · saved news "+newsTime+" · "+sourceNote:"News file changed · "+newsTime+" · "+sourceNote;
  }else{
   document.querySelector("#lastUpdated").textContent="News collected "+newsTime+" · "+sourceNote;
  }
  document.querySelector("#recapTitle").textContent=newStoryIds.size?newStoryIds.size+" stories added recently":"No newly added stories in the last 24 hours";
  document.querySelector("#recapText").textContent=stories.length?"News from the sources below. Open any headline to read the original, and mark it seen when you're done.":"The news service is running, but the sources did not return matching headlines. Try refreshing shortly.";
  document.querySelector("footer").textContent="GamePulse · News collection runs about every 15 minutes. Check news reloads the latest published collection; it does not start a collection.";
 }catch(err){
  sourceStatuses=[];renderSourceHealth();
  stories=[];
  document.querySelector("#lastUpdated").textContent="News connection unavailable";
  document.querySelector("#recapTitle").textContent="Couldn't reach the news feed";
  document.querySelector("#recapText").textContent="The news file has not been generated yet. The automatic news update may still be running; try again shortly.";
 }finally{
  isLoading=false;
  refreshButton.disabled=false;
  refreshButton.textContent="↻ Check news";
  render();
  if(refreshQueued){refreshQueued=false;loadNews(true);}
 }
}
nav.addEventListener("click",e=>{const b=e.target.closest("[data-game]");if(b){selected=b.dataset.game;render();}});
document.querySelector(".quick").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(b){filter=b.dataset.filter;render();}});
feed.addEventListener("click",e=>{const link=e.target.closest("[data-story-link]");if(link){const id=String(link.dataset.storyLink);if(!seen.has(id)){seen.add(id);localStorage.setItem("gp-seen",JSON.stringify([...seen]));render();}}const b=e.target.closest("[data-seen]");if(b){const id=String(b.dataset.seen);seen.has(id)?seen.delete(id):seen.add(id);localStorage.setItem("gp-seen",JSON.stringify([...seen]));render();}});
document.querySelector("#refreshBtn").addEventListener("click",()=>loadNews(true));
document.querySelector("#markAllSeen").addEventListener("click",()=>{
 stories.forEach(s=>seen.add(String(s.id)));
 localStorage.setItem("gp-seen",JSON.stringify([...seen]));
 render();
});
document.querySelector("#sourceToggle").addEventListener("click",()=>{const list=document.querySelector("#sourceList"),button=document.querySelector("#sourceToggle");const show=list.hidden;list.hidden=!show;button.textContent=show?"Hide sources":"Show sources";button.setAttribute("aria-expanded",String(show));});
document.querySelector("#addGame").addEventListener("click",()=>alert("More games can be added in a future update."));
let deferredPrompt;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;const b=document.querySelector("#installBtn");b.hidden=false;b.onclick=async()=>{deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;b.hidden=true;};});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();loadNews();
