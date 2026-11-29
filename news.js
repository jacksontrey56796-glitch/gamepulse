// GamePulse live news aggregator (Netlify Function)
const SOURCES = [
  {name:"Fortnite Official",url:"https://www.fortnite.com/news",type:"html",games:["fortnite"],official:true},
  {name:"EA Madden",url:"https://www.ea.com/games/madden-nfl/news",type:"html",games:["madden"],official:true},
  {name:"Nintendo Official",url:"https://www.nintendo.com/en-gb/news.xml",type:"rss",games:["nintendo","pokemon"],official:true},
  {name:"Nintendo Life",url:"https://www.nintendolife.com/feeds/latest",type:"rss",games:["nintendo","pokemon"],official:false},
  {name:"IGN Games",url:"https://www.ign.com/rss/v2/articles/feed",type:"rss",games:["fortnite","madden","jwtg","pokemon","pokemongo"],official:false},
  {name:"GameSpot",url:"https://www.gamespot.com/feeds/news/",type:"rss",games:["fortnite","madden","jwtg","pokemon","pokemongo"],official:false},
  {name:"Pokémon News",url:"https://www.pokemon.com/us/pokemon-news",type:"html",games:["pokemon"],official:true},
  {name:"Pokémon GO News",url:"https://pokemongolive.com/news/",type:"html",games:["pokemongo"],official:true}
];
const clean=s=>(s||"").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();
function rssItems(xml,source){
 const entries=xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi)||[];
 return entries.slice(0,40).map((entry,i)=>{
  const get=tag=>{const m=entry.match(new RegExp("<"+tag+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+tag+">","i"));return m?clean(m[1]):""};
  let link=get("link");if(!link){const m=entry.match(/<link[^>]+href=["']([^"']+)["']/i);link=m?m[1]:"";}
  return {id:link||source.name+i,title:get("title"),summary:(get("description")||get("summary")||get("content")).slice(0,400),url:link,source:source.name,official:source.official,date:get("pubDate")||get("published")||get("updated")||new Date().toISOString()};
 }).filter(x=>x.title&&x.url);
}
function htmlItems(html,source){
 const out=[],seen=new Set(),re=/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))&&out.length<60){
  let url;try{url=new URL(m[1],source.url).href;}catch{continue;}
  const title=clean(m[2]);if(title.length<15||title.length>180||seen.has(url)||!url.startsWith("https://"))continue;
  seen.add(url);out.push({id:url,title,summary:"Open the original article for details.",url,source:source.name,official:source.official,date:new Date().toISOString()});
 }
 return out;
}
function gamesFor(item,source){
 const t=(item.title+" "+item.summary).toLowerCase(),g=[];
 if(source.games.includes("fortnite")&&/fortnite|epic games|battle royale|lego fortnite|fortnite festival/.test(t))g.push("fortnite");
 if(source.games.includes("madden")&&/madden|ultimate team|mut|ea sports madden/.test(t))g.push("madden");
 if(source.games.includes("jwtg")&&/jurassic world: the game|jurassic world game|jw the game|jurassic world alive/.test(t))g.push("jwtg");
 if(source.games.includes("pokemongo")&&/pokemon go|pokémon go|pokemongo|go fest|community day|raid hour/.test(t))g.push("pokemongo");
 if(source.games.includes("pokemon")&&/pokemon|pokémon|pokedex|pokémon presents/.test(t)&&!g.includes("pokemongo"))g.push("pokemon");
 if(source.games.includes("nintendo")&&/nintendo|switch 2|switch|mario|zelda|metroid|kirby|splatoon|pikmin/.test(t))g.push("nintendo");
 return g;
}
exports.handler=async()=>{
 const results=await Promise.allSettled(SOURCES.map(async source=>{
  const response=await fetch(source.url,{headers:{"user-agent":"GamePulse/1.0 gaming news dashboard","accept":"application/rss+xml, application/atom+xml, text/xml, text/html"}});
  if(!response.ok)throw new Error(source.name+" HTTP "+response.status);
  const body=await response.text();return (source.type==="rss"?rssItems(body,source):htmlItems(body,source)).map(item=>({...item,games:gamesFor(item,source)})).filter(item=>item.games.length);
 }));
 const all=[];results.forEach(r=>{if(r.status==="fulfilled")all.push(...r.value);});
 const unique=new Map();all.forEach(x=>{if(!unique.has(x.id))unique.set(x.id,x);});
 const stories=[...unique.values()].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,120);
 return {statusCode:200,headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300"},body:JSON.stringify({updatedAt:new Date().toISOString(),stories,sourceStatus:SOURCES.map((s,i)=>({name:s.name,ok:results[i].status==="fulfilled"}))})};
};
