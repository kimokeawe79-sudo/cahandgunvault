/* CA Handgun Vault app. Needs RAW and SITES (inline in index.html). */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const enc = encodeURIComponent;
const ico = (id, cls="") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
let PHOTOS = {};

// ---------- data ----------
const GUNS = []; let m = null;
RAW.split("\n").forEach(line => {
  if (!line.trim()) return;
  if (line[0] === "#") { m = line.slice(1); return; }
  const [model, t, bl, cal] = line.split("|");
  GUNS.push({ id: GUNS.length, mfr: m, model, t, bl: parseFloat(bl), cal });
});
const MFRS = [...new Set(GUNS.map(g => g.mfr))].sort((a,b) => a.localeCompare(b));
const calN = {}, mfrN = {};
GUNS.forEach(g => { calN[g.cal] = (calN[g.cal]||0)+1; mfrN[g.mfr] = (mfrN[g.mfr]||0)+1; });
const CALS = Object.keys(calN).sort((a,b) => calN[b]-calN[a]);
const BMIN = Math.floor(Math.min(...GUNS.map(g=>g.bl))*4)/4, BMAX = Math.ceil(Math.max(...GUNS.map(g=>g.bl))*4)/4;
const SHORT = {"Sturm, Ruger & Co.":"Ruger","CZ (Ceska Zbrojovka)":"CZ","Rock Island Armory (Armscor)":"Rock Island Armory","Strayer Voigt (Infinity)":"Infinity","Girsan (EAA)":"Girsan","Shark Coast Customs / SIG":"Shark Coast Customs","Heckler & Koch":"HK","Fabrique Nationale":"FN"};
const slug = s => s.toLowerCase().replace(/&/g," and ").replace(/\+/g," plus ").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function baseName(g){
  let s = g.model.replace(/\(.*?\)/g," ").replace(/\bSKU\s*\w+/gi," ").replace(/[*+]/g," ").replace(/\b\d{5,}\w*\b/g," ")
    .replace(/\b(CA|COMP|PAC|OSP|BBF|BTF|MBF|REBF|SAS|PPF|MS|TS|NIL|UN-WD|BLK|ORCHID|GOOD|HG|ROSE)\b/gi," ").replace(/-?\s*\d{5}\b/g," ").replace(/\s+/g," ").trim();
  if (!s) s = g.model.replace(/[*+]/g,"");
  return `${SHORT[g.mfr]||g.mfr} ${s}`.trim();
}
GUNS.forEach(g => {
  g.base = baseName(g); g.type = g.t==="P" ? "Pistol" : "Revolver";
  g.no = "No. " + String(g.id+1).padStart(4,"0");
  g.hay = (g.mfr+" "+g.model+" "+g.cal+" "+g.base+" "+g.type).toLowerCase();
});

// ---------- persistent state ----------
const store = { get(k,d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
let SAFE = new Set(store.get("cahv.safe", []));
let CMP = store.get("cahv.cmp", []).filter(i => GUNS[i]);
const S = { q:"", t:"", cal:"", mfr:"", sort:"mfr", view: store.get("cahv.view","grid"), bmin:BMIN, bmax:BMAX, safe:false };

// ---------- static numbers ----------
document.querySelectorAll(".n-total").forEach(e => e.textContent = GUNS.length.toLocaleString());
document.querySelectorAll(".n-mfrs").forEach(e => e.textContent = MFRS.length);
document.querySelectorAll(".n-cals").forEach(e => e.textContent = CALS.length);
CALS.forEach(c => $("cal").insertAdjacentHTML("beforeend", `<option value="${esc(c)}">${esc(c)} (${calN[c]})</option>`));
MFRS.forEach(x => $("mfr").insertAdjacentHTML("beforeend", `<option value="${esc(x)}">${esc(x)} (${mfrN[x]})</option>`));

// ---------- pieces ----------
function plate(g, cls=""){
  const ph = PHOTOS[g.base];
  if (ph) return `<div class="plate ${cls}"><img loading="lazy" decoding="async" alt="${esc(g.base)}" src="${esc(ph)}"></div>`;
  const w = Math.max(50, Math.min(86, 46 + g.bl*6.5));
  return `<div class="plate ${cls}"><svg class="sil" viewBox="0 0 200 110" style="width:${w}%" role="img" aria-label="${g.type} silhouette"><use href="#${g.t==="P"?"pistol":"revolver"}"/></svg><span class="nophoto">No photo yet</span></div>`;
}
function card(g){
  const sv = SAFE.has(g.id), cm = CMP.includes(g.id);
  return `<article class="card" data-id="${g.id}" tabindex="0" aria-label="${esc(g.mfr+" "+g.model)}">
   <div style="position:relative">${plate(g)}<span class="tag">${g.type}</span>
    <div class="acts"><button type="button" class="ib${sv?" on":""}" data-act="save" title="${sv?"Remove from my safe":"Save to my safe"}" aria-pressed="${sv}">${ico(sv?"i-saved":"i-save")}</button><button type="button" class="ib${cm?" on":""}" data-act="cmp" title="${cm?"Remove from compare":"Add to compare"}" aria-pressed="${cm}">${ico("i-cmp")}</button></div></div>
   <div class="info"><div><div class="mk">${esc(g.mfr)}</div><h3 class="md">${esc(g.model)}</h3></div>
    <div class="specs"><span class="sp"><b>${esc(g.cal)}</b></span><span class="sp">${g.bl}&Prime; bbl</span></div></div>
   <span class="serial">${g.no}</span></article>`;
}

// ---------- browse tiles ----------
function roundSvg(c){
  const s = (c.match(/\d+/)||[9])[0]; const h = Math.min(62, 34 + (+s > 100 ? 18 : +s > 30 ? 10 : +s > 10 ? 4 : 0));
  return `<svg class="round" viewBox="0 0 16 62" aria-hidden="true"><defs><linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#8c6d2f"/><stop offset=".45" stop-color="#e7cd8f"/><stop offset="1" stop-color="#8c6d2f"/></linearGradient><linearGradient id="rc" x1="0" x2="1"><stop offset="0" stop-color="#6b4a2a"/><stop offset=".45" stop-color="#c58b58"/><stop offset="1" stop-color="#6b4a2a"/></linearGradient></defs>
   <path d="M3 ${62-h+14} Q8 ${62-h} 13 ${62-h+14} V62 H3Z" fill="url(#rc)"/><rect x="2" y="${62-h+20}" width="12" height="${h-20}" rx="1" fill="url(#rb)"/></svg>`;
}
$("cals").innerHTML = CALS.slice(0,12).map(c => `<button type="button" class="cal-t" data-cal="${esc(c)}">${roundSvg(c)}<b>${esc(c)}</b><span>${calN[c]} models</span></button>`).join("");
function mfrTiles(all){
  const list = all ? MFRS : [...MFRS].sort((a,b)=>mfrN[b]-mfrN[a]).slice(0,12);
  $("makers").innerHTML = list.map(x => {
    const g = GUNS.find(g => g.mfr===x && PHOTOS[g.base]);
    const im = g ? `<img loading="lazy" alt="" src="${esc(PHOTOS[g.base])}">` : `<svg viewBox="0 0 200 110" style="width:70%;color:#2a2d31"><use href="#pistol"/></svg>`;
    return `<button type="button" class="mk-t" data-mfr="${esc(x)}"><span class="ph">${im}</span><span><b>${esc(x)}</b><span>${mfrN[x]} model${mfrN[x]===1?"":"s"}</span></span></button>`;
  }).join("");
  $("allMk").textContent = all ? "Show top makers" : `Show all ${MFRS.length} makers`;
}
let allMk = false;
$("allMk").onclick = () => { allMk = !allMk; mfrTiles(allMk); };
$("cals").onclick = e => { const b = e.target.closest(".cal-t"); if (b) setFilter({cal:b.dataset.cal}); };
$("makers").onclick = e => { const b = e.target.closest(".mk-t"); if (b) setFilter({mfr:b.dataset.mfr}); };

// ---------- filtering ----------
function filtered(){
  const words = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  const r = GUNS.filter(g => (!S.t||g.t===S.t) && (!S.cal||g.cal===S.cal) && (!S.mfr||g.mfr===S.mfr) && g.bl>=S.bmin-1e-9 && g.bl<=S.bmax+1e-9 && (!S.safe||SAFE.has(g.id)) && words.every(w=>g.hay.includes(w)));
  const by = {
    "mfr": (a,b)=>a.mfr.localeCompare(b.mfr)||a.model.localeCompare(b.model,undefined,{numeric:true}),
    "model": (a,b)=>a.model.localeCompare(b.model,undefined,{numeric:true}),
    "cal": (a,b)=>a.cal.localeCompare(b.cal)||a.mfr.localeCompare(b.mfr),
    "bl-asc": (a,b)=>a.bl-b.bl||a.mfr.localeCompare(b.mfr),
    "bl-desc": (a,b)=>b.bl-a.bl||a.mfr.localeCompare(b.mfr)
  }[S.sort];
  return r.sort(by);
}
let LIST = [], shown = 0, lastGrp = null, grpN = {}; const PAGE = 48;
function render(){
  LIST = filtered(); shown = 0; lastGrp = null; grpN = {};
  LIST.forEach(g => grpN[g.mfr] = (grpN[g.mfr]||0)+1);
  $("grid").innerHTML = "";
  $("main").className = S.view === "list" ? "list" : "";
  $("count").innerHTML = `<b>${LIST.length.toLocaleString()}</b> of ${GUNS.length.toLocaleString()} handguns${S.safe?" in your safe":""}`;
  $("empty").hidden = LIST.length > 0;
  chipsActive(); syncUrl(); more();
}
function more(){
  if (shown >= LIST.length) return;
  const grouped = S.sort === "mfr" && !S.mfr;
  let h = "";
  LIST.slice(shown, shown+PAGE).forEach(g => {
    if (grouped && g.mfr !== lastGrp){ lastGrp = g.mfr; h += `<div class="grp"><h3>${esc(g.mfr)}</h3><span>${grpN[g.mfr]} model${grpN[g.mfr]===1?"":"s"}</span><a href="/makers/${slug(g.mfr)}/">Maker page &rarr;</a></div>`; }
    h += card(g);
  });
  $("grid").insertAdjacentHTML("beforeend", h);
  shown += PAGE;
}
new IntersectionObserver(e => { if (e[0].isIntersecting) more(); }, {rootMargin:"900px"}).observe($("sentinel"));

function chipsActive(){
  const a = [];
  if (S.q) a.push(["q", `“${S.q}”`]);
  if (S.t) a.push(["t", S.t==="P"?"Pistols":"Revolvers"]);
  if (S.cal) a.push(["cal", S.cal]);
  if (S.mfr) a.push(["mfr", S.mfr]);
  if (S.bmin>BMIN || S.bmax<BMAX) a.push(["b", `Barrel ${S.bmin}–${S.bmax}″`]);
  if (S.safe) a.push(["safe", "My safe"]);
  const n = a.filter(x => x[0]!=="q").length; $("fN").textContent = n || ""; $("fN").dataset.n = n;
  $("active").innerHTML = a.map(([k,l]) => `<button type="button" class="tag-x" data-k="${k}">${esc(l)}</button>`).join("") + (a.length>1 ? `<button type="button" class="tag-clear" data-k="all">Clear all</button>` : "");
}
$("active").onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k;
  if (k==="all") return clearAll();
  if (k==="b") setFilter({bmin:BMIN,bmax:BMAX}, false); else setFilter({[k]: k==="safe"?false:""}, false); };
function clearAll(){ setFilter({q:"",t:"",cal:"",mfr:"",bmin:BMIN,bmax:BMAX,safe:false}, false); }
$("emptyClear").onclick = clearAll;

function setFilter(o, scroll=true){
  Object.assign(S, o); syncControls(); render();
  if (scroll) document.getElementById("catalog").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
}
function syncControls(){
  $("q").value = S.q; $("hq").value = S.q; $("cal").value = S.cal; $("mfr").value = S.mfr; $("sort").value = S.sort;
  [...$("typeSeg").children].forEach(b => b.classList.toggle("on", b.dataset.v === S.t));
  [...$("viewSeg").children].forEach(b => b.classList.toggle("on", b.dataset.v === S.view));
  $("bmin").value = S.bmin; $("bmax").value = S.bmax; paintRange();
  $("safeBtn").classList.toggle("on", S.safe);
}
function syncUrl(){
  const u = new URLSearchParams();
  if (S.q) u.set("q",S.q); if (S.mfr) u.set("mfr",S.mfr); if (S.cal) u.set("cal",S.cal); if (S.t) u.set("type",S.t);
  const s = u.toString(); history.replaceState(null, "", s ? "?"+s+location.hash : location.pathname+location.hash);
}

// ---------- controls ----------
let tmr;
$("q").addEventListener("input", e => { clearTimeout(tmr); tmr = setTimeout(() => { S.q = e.target.value.trim(); $("hq").value = S.q; render(); }, 120); });
$("hform").addEventListener("submit", e => { e.preventDefault(); setFilter({q: $("hq").value.trim()}); });
document.querySelector(".quick").onclick = e => { const b = e.target.closest("[data-q]"); if (b) setFilter({q:b.dataset.q}); };
$("typeSeg").onclick = e => { const b = e.target.closest("button"); if (b) setFilter({t:b.dataset.v}, false); };
$("viewSeg").onclick = e => { const b = e.target.closest("button"); if (!b) return; S.view = b.dataset.v; store.set("cahv.view", S.view); syncControls(); render(); };
$("cal").onchange = e => setFilter({cal:e.target.value}, false);
$("mfr").onchange = e => setFilter({mfr:e.target.value}, false);
$("sort").onchange = e => setFilter({sort:e.target.value}, false);
["bmin","bmax"].forEach(id => { const el = $(id); el.min = BMIN; el.max = BMAX; });
function paintRange(){
  const a = +$("bmin").value, b = +$("bmax").value, span = BMAX-BMIN;
  $("bfill").style.left = ((a-BMIN)/span*100)+"%"; $("bfill").style.right = ((BMAX-b)/span*100)+"%";
  $("bout").textContent = `${a}″ – ${b}″`;
}
let rt;
["bmin","bmax"].forEach(id => $(id).addEventListener("input", () => {
  let a = +$("bmin").value, b = +$("bmax").value;
  if (a > b){ if (id==="bmin") a = b; else b = a; $("bmin").value = a; $("bmax").value = b; }
  S.bmin = a; S.bmax = b; paintRange(); clearTimeout(rt); rt = setTimeout(render, 90);
}));
$("safeBtn").onclick = () => { if (!SAFE.size && !S.safe) return toast("Your safe is empty. Tap the bookmark on any gun to save it."); setFilter({safe:!S.safe}); };

$("ftoggle").onclick = () => { const c = document.querySelector(".controls"); const o = c.classList.toggle("fopen"); $("ftoggle").setAttribute("aria-expanded", o); };

// ---------- save + compare ----------
function toast(msg){ const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2200); }
function toggleSave(id){
  SAFE.has(id) ? SAFE.delete(id) : SAFE.add(id); store.set("cahv.safe", [...SAFE]);
  $("safeN").textContent = SAFE.size || ""; $("safeN").dataset.n = SAFE.size;
  toast(SAFE.has(id) ? `Saved ${GUNS[id].base} to your safe` : `Removed ${GUNS[id].base}`);
  refreshCard(id); if (S.safe) render();
}
function toggleCmp(id){
  const i = CMP.indexOf(id);
  if (i >= 0) CMP.splice(i,1);
  else { if (CMP.length >= 4) return toast("You can compare up to 4. Remove one first."); CMP.push(id); }
  store.set("cahv.cmp", CMP); dock(); refreshCard(id);
}
function refreshCard(id){
  document.querySelectorAll(`.card[data-id="${id}"]`).forEach(c => c.outerHTML = card(GUNS[id]));
  if ($("drawer").dataset.id == id) drawerActs(GUNS[id]);
}
function dock(){
  $("dockN").textContent = CMP.length;
  $("slots").innerHTML = [0,1,2,3].map(i => { const g = GUNS[CMP[i]];
    if (!g) return `<span class="slot empty-s"></span>`;
    const ph = PHOTOS[g.base];
    return `<button type="button" class="slot" data-id="${g.id}" title="Remove ${esc(g.base)}">${ph?`<img alt="" src="${esc(ph)}">`:`<svg viewBox="0 0 200 110" style="width:80%;color:#2a2d31"><use href="#${g.t==="P"?"pistol":"revolver"}"/></svg>`}</button>`; }).join("");
  $("dock").classList.toggle("show", CMP.length > 0);
  $("cmpGo").disabled = CMP.length < 2; $("cmpGo").style.opacity = CMP.length < 2 ? .5 : 1;
}
$("slots").onclick = e => { const b = e.target.closest(".slot[data-id]"); if (b) toggleCmp(+b.dataset.id); };
$("cmpClr").onclick = () => { const was = [...CMP]; CMP = []; store.set("cahv.cmp", CMP); dock(); was.forEach(refreshCard); };
$("cmpGo").onclick = () => { if (CMP.length >= 2) openCompare(); };
function openCompare(){
  const gs = CMP.map(i => GUNS[i]);
  const row = (label, f, diffable) => { const vals = gs.map(f); const d = diffable && new Set(vals.map(String)).size > 1;
    return `<tr><th>${label}</th>${vals.map(v => `<td class="${d?"diff":""}">${v}</td>`).join("")}</tr>`; };
  $("cmp").innerHTML = `<table class="ctable"><tbody>
    <tr><th></th>${gs.map(g => `<td>${plate(g)}<div class="mk" style="margin-top:12px">${esc(g.mfr)}</div><div class="md">${esc(g.model)}</div></td>`).join("")}</tr>
    ${row("Type", g => g.type, true)}${row("Caliber", g => esc(g.cal), true)}${row("Barrel", g => g.bl+"″", true)}
    ${row("Roster", g => "Listed thru 01/01/27", false)}
    ${row("Reviews", g => `<a href="https://www.youtube.com/results?search_query=${enc(g.base+" review")}" target="_blank" rel="noopener nofollow">Video reviews</a><br><a href="https://www.google.com/search?q=${enc(g.base+" problems issues recall")}" target="_blank" rel="noopener nofollow">Known issues</a>`, false)}
    ${row("Buy", g => `<a href="https://www.google.com/search?q=${enc(g.base+" California compliant for sale")}" target="_blank" rel="noopener nofollow">CA dealers</a><br><a href="https://www.gunbroker.com/All/search?Keywords=${enc(g.base)}" target="_blank" rel="noopener nofollow">GunBroker</a>`, false)}
    <tr><th></th>${gs.map(g => `<td><button type="button" class="btn btn-ghost" data-open="${g.id}" style="padding:10px 12px;font-size:13px">Details</button></td>`).join("")}</tr>
  </tbody></table><p style="padding:12px 20px 18px;margin:0;color:var(--muted);font-size:13px">Values that differ are highlighted in brass.</p>`;
  $("modal").classList.add("show"); document.body.style.overflow = "hidden";
}
function closeCompare(){ $("modal").classList.remove("show"); document.body.style.overflow = ""; }
$("mclose").onclick = closeCompare;
$("modal").onclick = e => { if (e.target === $("modal")) closeCompare(); const b = e.target.closest("[data-open]"); if (b){ closeCompare(); openDrawer(GUNS[+b.dataset.open]); } };

// ---------- grid events ----------
function gridClick(e){
  const c = e.target.closest(".card"); if (!c) return; const id = +c.dataset.id;
  const a = e.target.closest("[data-act]");
  if (a){ e.stopPropagation(); return a.dataset.act === "save" ? toggleSave(id) : toggleCmp(id); }
  openDrawer(GUNS[id]);
}
$("grid").addEventListener("click", gridClick);
$("grid").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList.contains("card")) openDrawer(GUNS[+e.target.dataset.id]); });

// ---------- drawer ----------
function links(g){
  const b = g.base, site = SITES[g.mfr];
  const host = site ? site.replace(/^https?:\/\/(www\.)?/,"").replace(/\/.*$/,"") : "";
  return {
    reviews: [
      ["YouTube","Video reviews",`Hands-on reviews of the ${b}`,`https://www.youtube.com/results?search_query=${enc(b+" review")}`],
      ["YouTube","Range & torture tests","Accuracy and reliability on camera",`https://www.youtube.com/results?search_query=${enc(b+" range test")}`],
      ["Web","Written reviews","Gun press and blog reviews",`https://www.google.com/search?q=${enc(b+" review")}`],
      ["Web","Long-term owners","Owner reports after thousands of rounds",`https://www.google.com/search?q=${enc(b+" long term review owner")}`]
    ],
    problems: [
      ["Web","Known issues & recalls","Failures and common complaints",`https://www.google.com/search?q=${enc(b+" problems issues recall")}`],
      ["YouTube","Problems on video","Malfunctions caught on camera",`https://www.youtube.com/results?search_query=${enc(b+" problems")}`],
      ["Web","Negative owner reviews","“Don’t buy” and regret threads",`https://www.google.com/search?q=${enc(b+" negative review don't buy")}`],
      ["YouTube","Honest pros & cons","Balanced breakdowns",`https://www.youtube.com/results?search_query=${enc(b+" honest review cons")}`]
    ],
    buy: [
      ["Search","California dealers","“California compliant” in stock",`https://www.google.com/search?q=${enc(b+" California compliant for sale")}`],
      ["GunBroker","GunBroker","New and used listings",`https://www.gunbroker.com/All/search?Keywords=${enc(b)}`],
      ["Guns.com","Guns.com","Listings for this model",`https://www.google.com/search?q=${enc("site:guns.com "+b)}`],
      ["Shopping","Price comparison","Compare retailer prices",`https://www.google.com/search?tbm=shop&q=${enc(b)}`]
    ],
    maker: [
      [host||"Web",`${g.mfr} website`, host || "Official site search", site || `https://www.google.com/search?q=${enc(g.mfr+" firearms official site")}`],
      ["Specs","Model page & specs","The maker’s product page",`https://www.google.com/search?q=${enc((host?"site:"+host+" ":"")+b)}`],
      ["Images","More photos","See the real gun",`https://www.google.com/search?tbm=isch&q=${enc(g.mfr+" "+g.model.replace(/[*+]/g,""))}`],
      ["CA DOJ","Official roster","Certification listing","https://oag.ca.gov/firearms/certified-handguns/search"]
    ]
  };
}
const TABS = [["reviews","Reviews"],["problems","Problems"],["buy","Where to buy"],["maker","Maker & DOJ"]];
function drawerActs(g){
  const sv = SAFE.has(g.id), cm = CMP.includes(g.id);
  const el = $("drawer").querySelector(".d-acts"); if (!el) return;
  el.innerHTML = `<button type="button" class="btn btn-ghost${sv?" on":""}" data-act="save">${ico(sv?"i-saved":"i-save")}${sv?"In my safe":"Save to my safe"}</button>
    <button type="button" class="btn btn-ghost${cm?" on":""}" data-act="cmp">${ico("i-cmp")}${cm?"In compare":"Add to compare"}</button>
    <a class="btn btn-ghost" href="/makers/${slug(g.mfr)}/">All ${esc(g.mfr)}</a>`;
}
function openDrawer(g){
  const L = links(g);
  const sim = GUNS.filter(x => x.id!==g.id && x.cal===g.cal && x.t===g.t && Math.abs(x.bl-g.bl) <= .6)
    .sort((a,b) => (a.mfr===g.mfr)-(b.mfr===g.mfr) || Math.abs(a.bl-g.bl)-Math.abs(b.bl-g.bl) || (!!PHOTOS[b.base])-(!!PHOTOS[a.base])).slice(0,10);
  const d = $("drawer"); d.dataset.id = g.id;
  d.innerHTML = `<div class="d-top"><span class="serial">${g.no} &middot; CA DOJ roster</span><button type="button" class="x" id="dclose" aria-label="Close">&times;</button></div>
   <div class="d-hero">${plate(g)}<div class="mk" style="margin-top:18px">${esc(g.mfr)}</div><h2>${esc(g.model)}</h2><div class="d-acts"></div></div>
   <div class="specplate"><div><b>Type</b><span>${g.type}</span></div><div><b>Caliber</b><span>${esc(g.cal)}</span></div><div><b>Barrel</b><span>${g.bl}″</span></div><div><b>Listed thru</b><span>01/01/27</span></div></div>
   <div class="tabs" role="tablist">${TABS.map(([k,l],i) => `<button type="button" role="tab" data-tab="${k}" class="${i?"":"on"}">${l}</button>`).join("")}</div>
   <div class="links" id="dlinks"></div>
   ${sim.length ? `<div class="similar"><h4>Similar on the roster</h4><div class="strip-s">${sim.map(x => `<button type="button" class="mini" data-open="${x.id}">${plate(x)}<div>${esc(x.base)}<small>${esc(x.cal)} &middot; ${x.bl}″</small></div></button>`).join("")}</div></div>` : ""}
   <div class="note"><b>Buying in California:</b> you buy through a licensed CA dealer (FFL), need a Firearm Safety Certificate and wait 10 days before pickup. Online sellers ship to your dealer, not to you. Links search for &ldquo;${esc(g.base)}&rdquo;.</div>`;
  drawerActs(g); showTab(g, "reviews");
  document.body.classList.add("open-d"); document.body.style.overflow = "hidden";
  d.scrollTop = 0; $("dclose").focus();
  d.onclick = e => {
    const t = e.target.closest("[data-tab]"); if (t){ d.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("on", b===t)); return showTab(g, t.dataset.tab); }
    const a = e.target.closest("[data-act]"); if (a) return a.dataset.act === "save" ? toggleSave(g.id) : toggleCmp(g.id);
    const o = e.target.closest("[data-open]"); if (o) return openDrawer(GUNS[+o.dataset.open]);
    if (e.target.id === "dclose") closeDrawer();
  };
}
function showTab(g, k){ $("dlinks").innerHTML = links(g)[k].map(([src,t,s,u]) => `<a class="lk" href="${u}" target="_blank" rel="noopener nofollow"><span class="src">${esc(src)}</span><b>${esc(t)}</b><small>${esc(s)}</small></a>`).join(""); }
function closeDrawer(){ document.body.classList.remove("open-d"); document.body.style.overflow = ""; $("drawer").dataset.id = ""; }
$("scrim").onclick = closeDrawer;
document.addEventListener("keydown", e => { if (e.key === "Escape"){ if ($("modal").classList.contains("show")) closeCompare(); else closeDrawer(); } });

// ---------- vault door ----------
(function vault(){
  const NS = "http://www.w3.org/2000/svg";
  let t = "";
  for (let i = 0; i < 100; i++){ const a = i*3.6, long = i%10===0, mid = i%5===0;
    t += `<line x1="300" y1="${300-110}" x2="300" y2="${300-(long?94:mid?99:103)}" stroke="${long?"#e9e3d4":"#9aa1aa"}" stroke-width="${long?2.2:1.1}" transform="rotate(${a} 300 300)"/>`;
    if (long) t += `<text x="300" y="${300-78}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono,monospace" font-size="13" font-weight="600" fill="#e9e3d4" transform="rotate(${a} 300 300)">${i}</text>`; }
  $("ticks").innerHTML = t;
  let w = "";
  for (let i = 0; i < 3; i++) w += `<g transform="rotate(${i*120+30} 300 300)"><rect x="294" y="128" width="12" height="172" rx="5" fill="url(#gSpoke)"/><circle cx="300" cy="124" r="17" fill="url(#gKnob)" stroke="#16191c" stroke-width="2"/></g>`;
  $("wheel").innerHTML = w;
  let b = "";
  for (let i = 0; i < 16; i++){ const a = i*22.5; b += `<g transform="rotate(${a} 300 300)"><rect x="290" y="34" width="20" height="26" rx="3" fill="url(#gBolt)" stroke="#0e1012"/><rect x="293" y="38" width="14" height="3" fill="rgba(255,255,255,.25)"/></g>`; }
  $("bolts").innerHTML = b;
  const v = $("vault"), dial = $("dialg"), wheel = $("wheel");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let open = false, busy = false;
  function spinTo(deg, ms){ dial.style.transitionDuration = ms+"ms"; dial.style.transform = `rotate(${deg}deg)`; }
  function openIt(){
    if (busy) return; busy = true;
    if (open){ v.classList.remove("open"); setTimeout(() => { wheel.style.transform = "rotate(0deg)"; spinTo(0, 900); open = false; busy = false; $("openVault").textContent = "Open the vault"; }, reduce?0:1300); return; }
    const seq = [[-252,900],[144,800],[-79,700]]; let i = 0;
    (function step(){ if (i < seq.length){ spinTo(seq[i][0], reduce?0:seq[i][1]); i++; return setTimeout(step, reduce?0:seq[i-1][1]+120); }
      wheel.style.transform = "rotate(75deg)";
      setTimeout(() => { v.classList.add("open"); open = true; busy = false; $("openVault").textContent = "Close the vault"; }, reduce?0:800);
    })();
  }
  $("openVault").onclick = openIt;
  v.addEventListener("click", openIt);
  if (!reduce) setTimeout(() => spinTo(-79, 1400), 400);
})();

// ---------- deep links + boot ----------
(() => {
  const u = new URLSearchParams(location.search);
  if (u.get("q")) S.q = u.get("q");
  if (u.get("mfr") && MFRS.includes(u.get("mfr"))) S.mfr = u.get("mfr");
  if (u.get("cal") && CALS.includes(u.get("cal"))) S.cal = u.get("cal");
  if (u.get("type")==="P" || u.get("type")==="R") S.t = u.get("type");
  $("safeN").textContent = SAFE.size || ""; $("safeN").dataset.n = SAFE.size;
  syncControls(); mfrTiles(false); render(); dock();
  if (S.q || S.mfr || S.cal || S.t) setTimeout(() => document.getElementById("catalog").scrollIntoView(), 50);
})();
fetch("/photos.json").then(r => r.ok ? r.json() : {}).then(p => {
  PHOTOS = p || {}; const keep = shown; mfrTiles(allMk); render(); while (shown < keep) more(); dock();
}).catch(() => {});
})();
