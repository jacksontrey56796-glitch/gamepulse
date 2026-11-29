const games=[
 {id:"all",name:"All games",icon:"🎮"},{id:"fortnite",name:"Fortnite",icon:"🪂"},{id:"madden",name:"Madden / MUT",icon:"🏈"},{id:"jwtg",name:"JWTG",icon:"🦖"},{id:"nintendo",name:"Nintendo",icon:"🍄"},{id:"pokemon",name:"Pokémon",icon:"⚡"},{id:"pokemongo",name:"Pokémon GO",icon:"🌍"}
];
let stories=[],selected="all",filter="all",isLoading=false;
const seen=new Set(JSON.parse(localStorage.getItem("gp-seen")||"[]").map(String));
const nav=document.querySelector("#gameNav"),feed=document.querySelector("#feed");
const escapeHtml=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderNav(){nav.innerHTML=games.map(g=>`<button class="game ${selected===g.id?"active":""}" data-game="${g.id}"><span class="game-icon">${g.icon}</span>${g.name}</button>`).join("");}
function filteredStories(){return stories.filter(s=>(selected==="all"||s.games?.includes(selected))&&(filter==="all"||(filter==="unread"&&!seen.has(String(s.id)))||(filter==="important"&&s.mustKnow)||(filter==="leaks"&&(s.isHypex||s.source==="HYPEX"))));}
function niceDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?"Recently":d.toLocaleDateString(undefined,{month:"short",day:"numeric"});}
function render(){
 renderNav();document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter));
 const visible=filteredStories();document.querySelector("#caughtCount").textContent=stories.filter(s=>!seen.has(String(s.id))).length;
 document.querySelector("#feedTitle").textContent=selected==="all"?"Latest updates":games.find(g=>g.id===selected)?.name+" updates";
 document.querySelector("#storyCount").textContent=isLoading?"Checking sources…":`${visible.length} live stories`;
 const hypexNotice=filter==="leaks"?`<article class="story"><div class="story-icon">🔎</div><div class="story-content"><div class="story-top"><span class="category">HYPEX-only tracker</span><span class="level">Unconfirmed leaks</span></div><h3>Check HYPEX’s latest posts</h3><p>GamePulse will only treat HYPEX as an allowed Fortnite leak source. Only Fortnite-related posts from HYPEX appear here. Treat them as unconfirmed until Epic confirms them or they appear in-game.</p><div class="story-bottom"><span>Source: HYPEX</span><a href="https://x.com/HYPEX" target="_blank" rel="noopener">Open HYPEX ↗</a></div></div></article>`:"";
 feed.innerHTML=(visible.length?visible.map(s=>`<article class="story"><div class="story-icon">${games.find(g=>g.id===s.games?.[0])?.icon||"🎮"}</div><div class="story-content"><div class="story-top"><span class="category">${escapeHtml(s.source||"Gaming news")}</span><span class="level">${s.isLeak?"Unconfirmed leak":s.isHypex?"HYPEX post":s.official?"Official source":"News"}</span></div><h3><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a></h3><p>${escapeHtml(s.summary||"Open the original article for details.")}</p><div class="story-bottom"><span>${niceDate(s.date)} · ${s.official?"Official":"Reported"}</span><button data-seen="${escapeHtml(s.id)}">${seen.has(String(s.id))?"✓ Seen":"Mark seen"}</button></div></div></article>`).join(""):`<div class="empty">${isLoading?"Connecting to news sources…":"No live stories in this game/filter yet. Try All news or refresh."}</div>`)+hypexNotice;
}
async function loadNews(){
 if(isLoading)return;isLoading=true;render();
 try{
  const response=await fetch("/.netlify/functions/news?refresh="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("News endpoint returned "+response.status);
  const data=await response.json();
  stories=(data.stories||[]).map(s=>({...s,games:s.source==="HYPEX"?[...new Set([...(s.games||[]),"fortnite"])]:s.games,mustKnow:/update|event|deadline|season|patch|available|launch|release|maintenance|community day|raid|title update/i.test(s.title+" "+s.summary),isHypex:Boolean(s.isHypex)||s.source==="HYPEX",isLeak:Boolean(s.isLeak)}));
  const ok=(data.sourceStatus||[]).filter(s=>s.ok).length,total=(data.sourceStatus||[]).length;
  document.querySelector("#lastUpdated").textContent=`Live · ${ok}/${total} sources · updated ${new Date(data.updatedAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}`;
  document.querySelector("#recapTitle").textContent=stories.length?`${stories.length} updates found`:"No new stories yet";
  document.querySelector("#recapText").textContent=stories.length?"News from the sources below. Open any headline to read the original, and mark it seen when you're done.":"The news service is running, but the sources did not return matching headlines. Try refreshing shortly.";
  document.querySelector("footer").textContent="GamePulse · Headlines link to their original publishers. News refreshes when you open the app.";
 }catch(err){
  stories=[];document.querySelector("#lastUpdated").textContent="News connection unavailable";
  document.querySelector("#recapTitle").textContent="Couldn’t reach the news feed";
  document.querySelector("#recapText").textContent="The live news service may still be deploying. Refresh in a minute, or check that the Netlify function was included in the upload.";
 }finally{isLoading=false;render();}
}
nav.addEventListener("click",e=>{const b=e.target.closest("[data-game]");if(b){selected=b.dataset.game;render();}});
document.querySelector(".quick").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(b){filter=b.dataset.filter;render();}});
feed.addEventListener("click",e=>{const b=e.target.closest("[data-seen]");if(b){const id=String(b.dataset.seen);seen.has(id)?seen.delete(id):seen.add(id);localStorage.setItem("gp-seen",JSON.stringify([...seen]));render();}});
document.querySelector("#refreshBtn").addEventListener("click",loadNews);
document.querySelector("#addGame").addEventListener("click",()=>alert("More games can be added in a future update."));
let deferredPrompt;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;const b=document.querySelector("#installBtn");b.hidden=false;b.onclick=async()=>{deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;b.hidden=true;};});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();loadNews();
