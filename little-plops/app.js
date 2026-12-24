import { openDocs } from "/shared/session.js";

const db = await openDocs("little_plops");   // everyone but approved accounts is sent to Wellfed
const WHO = "plops-who-" + db.userId;
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const TYPES=[,['Hard pellets','Constipation side'],['Lumpy log','Constipation side'],['Cracked log','Typical'],['Smooth snake','Typical'],['Soft blobs','A little loose'],['Mushy','Loose side'],['Watery','Loose side']];
const SIZES=[,'Tiny','Small','Medium','Large','Huge'],SC=[1,.5,.64,.78,.9,1];
const COLORS={brown:['Brown','#b97e55','#7d4c2f'],dark:['Dark brown','#80543c','#4c2d1c',1],green:['Green','#9bc06d','#56773a'],yellow:['Yellow','#f2d272','#a8801f'],red:['Red','#e3736d','#973232'],black:['Black','#57494f','#2b2126',1],pale:['Pale','#f1e8da','#a08f79']};
const CARE={red:'Beets and red food coloring can do this. If it could be blood, call a doctor promptly.',black:'Iron and bismuth medicines can do this. If nothing explains it, or it looks like tar, call a doctor promptly.',pale:'Very pale, gray or white poop is worth a call to a doctor, especially for a baby.'};
const TINT={pink:['#ffb6cb','#c65b81'],mint:['#9fe3c8','#3f9274'],butter:['#ffe07d','#b98c1c'],sky:['#a9d8f7','#4788b3'],lilac:['#d5c2f5','#8264b5'],peach:['#ffc7a1','#c4713a']};

/* ---------- drawing: every picture lives in a 100 x 100 box ---------- */
const face=(x,y,s=1,lite)=>{const k=lite?'#fff4ee':'#3d2029',h=lite?'#3d2029':'#fff';return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-17" cy="6" rx="5" ry="3" fill="#ff7f9f" opacity=".7"/><ellipse cx="17" cy="6" rx="5" ry="3" fill="#ff7f9f" opacity=".7"/>${[-10,10].map(e=>`<ellipse cx="${e}" cy="-2" rx="4.6" ry="6.4" fill="${k}"/><circle cx="${e-1.4}" cy="-4.6" r="2" fill="${h}"/><circle cx="${e+1.6}" cy=".8" r="1" fill="${h}"/>`).join('')}<path d="M-4 5Q0 12 4 5Z" fill="#e2476f" stroke="${k}" stroke-width="1.6" stroke-linejoin="round"/></g>`};
const body=(m,c,d)=>`<g fill="${d}" stroke="${d}" stroke-width="6" stroke-linejoin="round">${m}</g><g fill="${c}">${m}</g>`;
const cs=a=>a.map(([x,y,r,q])=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${q||r}"/>`).join('');
const shine=(x,y,w=8)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w*.45}" fill="#fff" opacity=".45" transform="rotate(-18 ${x} ${y})"/>`;
const poopIn=(t,col)=>{const [,c,d,l]=COLORS[col]||COLORS.brown,f=(x,y,s)=>face(x,y,s,l);return[,
()=>body(cs([[49,64,19],[15,76,11],[84,75,12],[24,40,13],[69,33,13]]),c,d)+shine(41,52,5)+f(49,65,.72)+f(15,76,.4)+f(84,75,.42)+f(24,40,.46)+f(69,33,.46),
()=>body(cs([[20,56,14],[36,46,16],[55,48,17],[74,46,15],[84,59,12],[30,66,14],[50,68,15],[69,67,14]]),c,d)+shine(34,37)+f(52,57,.95),
()=>body('<rect x="9" y="36" width="82" height="40" rx="20"/>',c,d)+`<path d="M24 37l5 8-4 6M72 37l-4 7 5 6M35 75l3-7M64 75l-2-6 4-4" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`+shine(46,42,7)+f(50,57,.95),
()=>[[d,38],[c,32]].map(([s,w])=>`<path d="M21 66Q36 38 52 56T79 44" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`).join('')+shine(30,46,6)+f(52,57,.95),
()=>body(cs([[28,68,21,16],[73,70,20,15],[50,36,21,16]]),c,d)+shine(42,27,6)+f(28,69,.62)+f(73,71,.6)+f(50,37,.66),
()=>body(cs([[28,60,14],[45,50,16],[63,54,16],[76,65,12],[18,71,9],[52,70,16],[36,75,10],[68,76,10],[88,78,5],[10,56,4],[72,33,5],[28,38,4]]),c,d)+shine(42,41,6)+f(50,62,.9),
()=>body(cs([[50,70,40,16],[26,64,17,11],[76,76,18,10]])+'<path d="M36 22q9 13 0 18q-9-5 0-18zM64 30q8 11 0 16q-8-5 0-16z"/>',c,d)+shine(28,61,7)+f(50,70,.85)][t]?.()||''};
const drop='<path d="M50 10C64 32 80 46 80 62A30 30 0 0 1 20 62C20 46 36 32 50 10Z"/>';
const glass=(liq,d)=>`<path d="M20 18H80L73 86Q72 92 66 92H34Q28 92 27 86Z" fill="#fff" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M25 36Q38 30 50 36T75 36L70 84Q69 88 65 88H35Q31 88 30 84Z" fill="${liq}"/>`+shine(36,46,6)+face(50,62,.9);
const HELP={
water:['Water',()=>glass('#9fdcf7','#4c93b8')],
kiwi:['Kiwi',()=>`<circle cx="50" cy="52" r="41" fill="#a77b4f" stroke="#6f4c2b" stroke-width="4"/><circle cx="50" cy="52" r="34" fill="#a9d95d"/><ellipse cx="50" cy="52" rx="22" ry="18" fill="#f3f8cf"/>${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return `<circle cx="${50+28*Math.cos(a)}" cy="${52+26*Math.sin(a)}" r="2.3" fill="#3d2029"/>`}).join('')}`+face(50,52,.8)],
miralax:['MiraLAX',()=>`<rect x="32" y="9" width="36" height="18" rx="6" fill="#c3a8ee" stroke="#7a5cad" stroke-width="4"/><rect x="21" y="25" width="58" height="66" rx="16" fill="#fff" stroke="#7a5cad" stroke-width="4"/><rect x="23" y="42" width="54" height="34" fill="#e6daf9"/>`+face(50,59,.95)],
metamucil:['Metamucil',()=>`<path d="M58 40L68 6h12" fill="none" stroke="#ff8fae" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`+glass('#ffbe78','#c4713a')],
probiotic:['Probiotic',()=>`<g transform="rotate(-24 50 50)"><rect x="8" y="28" width="84" height="46" rx="23" fill="#fff4c9" stroke="#b9577a" stroke-width="4"/><path d="M50 30h19a21 21 0 0 1 0 42H50z" fill="#ff9dba"/></g>`+shine(28,48,7)+face(50,52,.95)],
fiber:['Fiber',()=>body(cs([[32,42,11],[48,35,12],[66,40,12],[78,46,7],[22,47,7]]),'#f2d79b','#b08435')+`<path d="M8 48H92Q90 90 50 90T8 48Z" fill="#9fe3c8" stroke="#3f9274" stroke-width="4" stroke-linejoin="round"/>`+shine(26,58,6)+face(50,66,.95)],
pear:['Pear',()=>`<path d="M50 20q0-10 8-14" stroke="#7d4c2f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M54 14q14-10 24 0q-12 10-24 0z" fill="#79b85a"/><path d="M50 18C66 18 64 36 72 46C94 74 74 92 50 92S6 74 28 46C36 36 34 18 50 18Z" fill="#d6e77a" stroke="#86983a" stroke-width="4"/>`+shine(36,48,6)+face(50,66,1)],
prunes:['Prunes',()=>`<path d="M52 20q12-14 26-8q-6 14-26 8z" fill="#79b85a"/><ellipse cx="50" cy="56" rx="40" ry="34" fill="#a888c9" stroke="#5f3f82" stroke-width="4"/><path d="M50 23q-7 9 0 16M22 45q9 0 11-9M79 46q-9 0-11-9M30 82q4-8 13-6M70 82q-4-8-13-6" stroke="#5f3f82" stroke-width="3" fill="none" stroke-linecap="round"/>`+face(50,57,1)]};
const SHAPES={star:'<path d="M50 9L62 35L91 38L69 58L76 87L50 72L24 87L31 58L9 38L38 35Z"/>',heart:'<path d="M50 88C10 62 6 44 10 32C17 12 41 14 50 32C59 14 83 12 90 32C94 44 90 62 50 88Z"/>',drop,bean:'<rect x="14" y="22" width="72" height="62" rx="31"/>'};
const customIn=(s,t)=>{const [c,d]=TINT[t]||TINT.pink;return body(SHAPES[s]||SHAPES.star,c,d)+shine(38,40,5)+face(50,56,.9)};
const svg=(m,w,s=1)=>`<svg width="${w}" height="${w}" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(${50-50*s} ${88-88*s}) scale(${s})">${m}</g></svg>`;
const at=(m,x,y,w,c='')=>`<g class="bob ${c}"><svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 100 100">${m}</svg></g>`;

/* ---------- state ---------- */
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),stamp=(d=new Date)=>iso(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const D=s=>{const [y,m,d]=s.slice(0,10).split('-').map(Number);return new Date(y,m-1,d)},fmt=(s,o)=>D(s).toLocaleDateString('en-US',o);
const time=s=>{const [h,m]=s.slice(11).split(':').map(Number);return (h%12||12)+':'+pad(m)+(h<12?' AM':' PM')};
const SAY={weekday:'long',month:'long',day:'numeric'};
let S={view:'cal',who:'me',month:iso(new Date).slice(0,7),sel:iso(new Date),filter:'all',n:60};
try{S.who=localStorage.getItem(WHO)||'me'}catch{}
let docs=new Map,store=null,ready=false,form=null,toastT,undo;
const all=k=>[...docs].filter(([,d])=>d.k===k).map(([id,d])=>({id,...d}));
const people=()=>{const p=all('person');return [p.find(x=>x.id==='me')||{id:'me',name:'Me',tint:'pink'},...p.filter(x=>x.id!=='me').sort((a,b)=>String(a.made).localeCompare(String(b.made)))]};
const who=()=>people().find(p=>p.id===S.who)||people()[0];
const logs=()=>{const w=who().id;return [...docs].filter(([,d])=>(d.k==='poop'||d.k==='help')&&d.who===w&&typeof d.at==='string').map(([id,d])=>({id,...d})).sort((a,b)=>b.at.localeCompare(a.at))};
const helper=id=>{if(Object.hasOwn(HELP,id))return{name:HELP[id][0],art:HELP[id][1]()};const c=docs.get(id);return{name:c?.name||'Helper',art:customIn(c?.shape,c?.tint)}};
const title=e=>e.k==='poop'?`${TYPES[e.type]?.[0]||'Poop'}, ${(SIZES[e.size]||'').toLowerCase()}, ${(COLORS[e.color]?.[0]||'').toLowerCase()}`:(e.helps||[]).map(h=>helper(h).name).join(', ');
const art=(e,w)=>e.k==='poop'?svg(poopIn(e.type,e.color),w,SC[e.size]||1):svg(helper(e.helps?.[0]).art,w);

/* ---------- saving: one row per entry in Supabase (app_documents), private to the signed-in account ---------- */
const fail=e=>{console.error(e);toast('That did not save. Check your connection and try again.')};
const put=async(id,d)=>{try{await store.set(id,d);docs.set(id,d);render();return true}catch(e){fail(e);return false}};
const drop1=async id=>{try{await store.del(id);docs.delete(id);render();return true}catch(e){fail(e);return false}};
const note=t=>{$('notice').hidden=!t;$('notice').firstChild.textContent=t||''};
const connect=()=>db.load(d=>{docs=d;ready=true;store=db;note('');render()},()=>note(ready?'Could not refresh your log. Check your connection.':'Your saved log did not load. Check your connection and reopen the page.'));

/* ---------- page ---------- */
const row=e=>`<button class="row ${e.k==='help'?'h':''}" id="r-${esc(e.id)}" data-act="edit" data-id="${esc(e.id)}"><span class="pic">${art(e,50)}</span><span><strong>${esc(title(e))}</strong>${e.k==='poop'?`<small>Bristol type ${esc(e.type)}</small>`:''}${e.note?`<small style="display:block">${esc(e.note)}</small>`:''}</span><small>${esc(time(e.at))}</small></button>`;
const empty=t=>`<div class="empty">${svg(poopIn(4,'brown'),72)}<span>${t}</span></div>`;
function render(){
  const f=document.activeElement?.id,L=logs(),w=who(),today=iso(new Date),P=people();
  $('people').innerHTML=P.map(p=>`<button id="p-${esc(p.id)}" data-act="who" data-id="${esc(p.id)}" aria-pressed="${p.id===w.id}">${svg(customIn('bean',p.tint),32)}${esc(p.name)}</button>`).join('')+`<button class="add" id="p-edit" data-act="person" data-id="${esc(w.id)}">Edit</button><button class="add" id="p-add" data-act="person">Add person</button>`;
  const lp=L.find(e=>e.k==='poop');
  if(ready){
    const n=lp?Math.round((D(today)-D(lp.at))/864e5):0;
    $('last').textContent=!lp?'Ready for the first plop':n<=0?'Last poop was today':n===1?'Last poop was yesterday':`Last poop was ${n} days ago`;
    $('sub').textContent=lp?`${TYPES[lp.type]?.[0]}, ${time(lp.at)}${n>1?' on '+fmt(lp.at,{month:'short',day:'numeric'}):''}`:'Log one whenever it happens. Quiet days need nothing.';
  }
  $('scene').innerHTML=`<path d="M0 0H400V130H0Z" fill="#ffd9e4"/><g stroke="#ffc6d6" stroke-width="2"><path d="M0 40H400M0 85H400M50 0V130M110 0V130M170 0V130M230 0V130M290 0V130M350 0V130"/></g><path d="M0 128H400V190H0Z" fill="#c4efdf"/><ellipse cx="200" cy="172" rx="86" ry="10" fill="#8fd3ba"/>
  <g stroke="#b9577a" stroke-width="4" stroke-linejoin="round"><rect x="148" y="14" width="104" height="66" rx="16" fill="#fff"/><path d="M160 26h14" stroke="#ffb6cb" stroke-width="8" stroke-linecap="round"/><path d="M172 140H228L236 168Q236 172 230 172H170Q164 172 164 168Z" fill="#ffeef3"/><path d="M132 82H268Q268 148 200 148T132 82Z" fill="#fff"/><rect x="124" y="68" width="152" height="22" rx="11" fill="#ffb6cb"/></g>${face(200,114,1.35)}
  ${at(poopIn(lp?.type||4,lp?.color||'brown'),28,90,92)}${at(HELP.water[1](),282,104,62,'b')}${at(HELP.kiwi[1](),340,118,50)}<g fill="#fff" opacity=".85"><circle cx="100" cy="40" r="9"/><circle cx="78" cy="62" r="5"/><circle cx="312" cy="34" r="7"/><circle cx="334" cy="60" r="11"/></g>`;
  for(const v of['cal','list'])$('v-'+v).setAttribute('aria-pressed',S.view===v);
  if(S.view==='cal')calendar(L,today);else list(L,today);
  if(f&&document.activeElement?.id!==f)$(f)?.focus({preventScroll:true});
}
function calendar(L,today){
  const [y,m]=S.month.split('-').map(Number),first=new Date(y,m-1,1),days=new Date(y,m,0).getDate(),by={};
  L.forEach(e=>(by[e.at.slice(0,10)]??=[]).push(e));
  $('tools').innerHTML=`<div class="month"><button id="m-prev" data-act="month" data-n="-1" aria-label="Previous month">‹</button><h2>${first.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><button id="m-next" data-act="month" data-n="1" aria-label="Next month">›</button></div>`;
  let h='<div class="cal">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<b>${d}</b>`).join('')+'<span></span>'.repeat(first.getDay());
  for(let d=1;d<=days;d++){
    const k=S.month+'-'+pad(d),E=by[k]||[],p=E.filter(e=>e.k==='poop'),a=[...new Set(E.filter(e=>e.k==='help').flatMap(e=>e.helps||[]))];
    h+=`<button id="d-${k}" data-act="day" data-d="${k}" aria-pressed="${S.sel===k}" class="${p.length?'has':a.length?'aid':''} ${k===today?'now':''} ${k>today?'late':''}" aria-label="${fmt(k,SAY)}, ${p.length} poop${p.length===1?'':'s'}, ${a.length} helper${a.length===1?'':'s'}">${d}${p.length>1?`<i>${p.length}</i>`:''}${p.length?art(p[0],34):''}<span class="minis">${a.slice(0,2).map(x=>svg(helper(x).art,19)).join('')}</span></button>`;
  }
  h+='</div>';
  const E=by[S.sel]||[];
  h+=`<h3>${S.sel===today?'Today, ':''}${fmt(S.sel,SAY)}</h3>`+(E.length?E.map(row).join(''):empty(S.sel>today?'This day has not happened yet.':'Nothing logged this day.'));
  if(S.sel<today)h+=`<div class="two" style="margin-top:12px"><button class="mint" id="a-poop" data-act="poop" data-d="${S.sel}">Add a poop here</button><button class="mint" id="a-help" data-act="help" data-d="${S.sel}">Add a helper here</button></div>`;
  $('view').innerHTML=h;
}
function list(L,today){
  $('tools').innerHTML=L.length?'<button class="mint" id="copy" data-act="copy">Copy for the doctor</button>':'';
  const F=L.filter(e=>S.filter==='all'||e.k===S.filter);let h=`<div class="seg" role="group" aria-label="Show" style="width:max-content">${[['all','All'],['poop','Poops'],['help','Helpers']].map(([k,t])=>`<button id="f-${k}" data-act="filter" data-f="${k}" aria-pressed="${S.filter===k}">${t}</button>`).join('')}</div>`,last;
  for(const e of F.slice(0,S.n)){const d=e.at.slice(0,10);if(d!==last)h+=`<h3>${d===today?'Today, ':''}${fmt(d,d.slice(0,4)===today.slice(0,4)?SAY:{...SAY,year:'numeric'})}</h3>`;last=d;h+=row(e)}
  if(!F.length)h+='<div style="margin-top:16px">'+empty(ready?'Nothing here yet. Your log will line up here, newest first.':'Opening the log.')+'</div>';
  if(F.length>S.n)h+='<button class="plain" id="more" data-act="more">Show older entries</button>';
  $('view').innerHTML=h;
}
function toast(t,u){clearTimeout(toastT);undo=u;$('toast').innerHTML=`<span style="padding:6px 12px 6px 0">${esc(t)}</span>${u?'<button id="undo" data-act="undo">Undo</button>':''}`;$('toast').hidden=false;toastT=setTimeout(()=>$('toast').hidden=true,u?8000:4000)}

/* ---------- sheets ---------- */
const radio=(n,v,on,m,type='radio')=>`<label><input class="sr" type="${type}" name="${n}" id="i-${n}-${esc(v)}" value="${esc(v)}" ${on?'checked':''}><span>${m}</span></label>`;
const tints=(n,v)=>`<div class="opts five">${Object.keys(TINT).map(t=>radio(n,t,t===v,svg(customIn('bean',t),40))).join('')}</div>`;
const whenF=f=>`<fieldset><legend>When</legend><div class="pills">${radio('when','now',f.when==='now','Right now')}${radio('when','pick',f.when==='pick','Pick a time')}</div><input type="datetime-local" id="f-at" name="at" aria-label="Date and time" value="${esc(f.at)}" ${f.when==='now'?'hidden':''}></fieldset><label class="lab" for="f-note" style="margin-top:18px">Note</label><textarea id="f-note" name="note" rows="2" maxlength="500" placeholder="${f.k==='poop'?'Strained, tummy ache, felt easy':'How much, which kind'}">${esc(f.note)}</textarea>`;
const helpGrid=f=>Object.keys(HELP).concat(all('helper').filter(h=>!h.off||f.helps.includes(h.id)).map(h=>h.id)).map(i=>{const h=helper(i);return radio('helps',i,f.helps.includes(i),svg(h.art,52)+esc(h.name),'checkbox')}).join('');
function hint(){const g=new FormData($('dlg').querySelector('form')),t=g.get('type'),c=g.get('color');if($('h-type')){$('h-type').textContent=t?`Bristol type ${t}: ${TYPES[t][1].toLowerCase()}.`:'Pick the closest match.';$('h-col').hidden=!CARE[c];$('h-col').textContent=CARE[c]||''}}
function open(f){
  form=f;const nm=(people().find(p=>p.id===f.who)||who()).name,n=nm==='Me'?'':' for '+esc(nm),x='<button type="button" class="x" id="x" data-act="close" aria-label="Close">×</button>';
  const foot=(t,del)=>`<p class="err" id="err" role="alert" hidden></p><div class="foot">${del?`<button type="button" class="plain" id="del" data-act="${del}">Delete</button>`:''}<button class="main" id="save">${t}</button></div>`;
  let h;
  if(f.k==='poop')h=`<h2 id="dt">${f.id?'Edit poop':'Log a poop'}${n}</h2><fieldset><legend>What was it like?</legend><div class="opts">${[1,2,3,4,5,6,7].map(t=>radio('type',t,f.type==t,svg(poopIn(t,'brown'),58)+TYPES[t][0])).join('')}</div><p class="hint" id="h-type"></p></fieldset><fieldset><legend>Size</legend><div class="opts five">${[1,2,3,4,5].map(s=>radio('size',s,f.size==s,svg(poopIn(4,'brown'),46,SC[s])+SIZES[s])).join('')}</div></fieldset><fieldset><legend>Color</legend><div class="opts">${Object.keys(COLORS).map(c=>radio('color',c,f.color===c,svg(poopIn(4,c),46)+COLORS[c][0])).join('')}</div><p class="hint care" id="h-col" hidden></p></fieldset>`+whenF(f)+foot(f.id?'Save changes':'Save poop',f.id&&'del');
  else if(f.k==='help')h=`<h2 id="dt">${f.id?'Edit helpers':'Log a helper'}${n}</h2><fieldset><legend>Pick one or more</legend><div class="opts" id="hg">${helpGrid(f)}</div></fieldset>
  <button type="button" class="plain" id="own" data-act="own" style="margin-top:12px">Make your own helper</button><div class="mine" id="mine" hidden><label class="lab" for="n-name">Name</label><input type="text" id="n-name" name="nname" maxlength="30" autocomplete="off" placeholder="Morning walk"><fieldset><legend>Shape</legend><div class="opts five">${Object.keys(SHAPES).map((s,i)=>radio('nshape',s,!i,svg(customIn(s,'butter'),42))).join('')}</div></fieldset><fieldset><legend>Color</legend>${tints('ntint','sky')}</fieldset><button type="button" class="main" id="n-add" data-act="addown" style="margin-top:14px">Add helper</button>
  ${all('helper').some(x=>!x.off)?`<p class="lab" style="margin:16px 0 8px">Your helpers</p><div class="two">${all('helper').filter(x=>!x.off).map(x=>`<button type="button" class="plain" id="o-${esc(x.id)}" data-act="off" data-id="${esc(x.id)}">Remove ${esc(x.name)}</button>`).join('')}</div>`:''}</div>`+whenF(f)+foot(f.id?'Save changes':'Save helpers',f.id&&'del');
  else h=`<h2 id="dt">${f.id?'Edit '+esc(f.name):'Add a person'}</h2><label class="lab" for="f-name" style="margin-top:18px">Name</label><input type="text" id="f-name" name="name" maxlength="30" autocomplete="off" value="${esc(f.name)}"><fieldset><legend>Color</legend>${tints('tint',f.tint)}</fieldset>`+foot(f.id?'Save changes':'Add person',f.id&&f.id!=='me'&&'delp');
  $('dlg').innerHTML=`<form id="form" novalidate>${x}${h}</form>`;if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;hint();
}
const read=()=>{const g=new FormData($('form')),f={...form};if(f.k==='person'){f.name=g.get('name').trim();f.tint=g.get('tint')||'pink'}else{f.when=g.get('when');f.at=g.get('at')||'';f.note=g.get('note').trim();if(f.k==='poop'){f.type=+g.get('type')||0;f.size=+g.get('size');f.color=g.get('color')}else f.helps=g.getAll('helps')}return f};
const err=t=>{$('err').textContent=t;$('err').hidden=false;$('err').scrollIntoView({block:'nearest'})};
const uid=()=>'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const start=(k,day)=>open({k,who:who().id,when:day?'pick':'now',at:day?day+'T12:00':stamp(),note:'',type:0,size:3,color:'brown',helps:[]});
async function save(){
  const f=read(),b=$('save');
  if(f.k==='person'){if(!f.name)return err('Add a name first.');b.disabled=true;const id=f.id||uid();if(await put(id,{k:'person',name:f.name,tint:f.tint,made:f.made||stamp()})){pick(id);$('dlg').close()}else b.disabled=false;return}
  if(f.k==='poop'&&!f.type)return err('Pick what it was like first.');
  if(f.k==='help'&&!f.helps.length)return err('Pick at least one helper.');
  if(f.when==='now')f.at=stamp();if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(f.at))return err('Pick a date and time.');f.at=f.at.slice(0,16);
  if(f.at>stamp())return err('That time is in the future.');
  b.disabled=true;const d={k:f.k,who:f.who,at:f.at,note:f.note,...(f.k==='poop'?{type:f.type,size:f.size,color:f.color}:{helps:f.helps})};
  if(await put(f.id||uid(),d)){S.sel=f.at.slice(0,10);S.month=S.sel.slice(0,7);$('dlg').close();render();toast(f.id?'Changes saved':f.k==='poop'?'Plop! Saved.':'Helper saved.')}else b.disabled=false;
}
const pick=id=>{S.who=id;S.n=60;try{localStorage.setItem(WHO,id)}catch{}render()};
const ACT={
  poop:b=>start('poop',b.dataset.d),help:b=>start('help',b.dataset.d),
  who:b=>pick(b.dataset.id),person:b=>{const p=people().find(p=>p.id===b.dataset.id);open(p?{...p,k:'person'}:{k:'person',name:'',tint:'mint'})},
  view:b=>{S.view=b.dataset.v;render()},filter:b=>{S.filter=b.dataset.f;S.n=60;render()},more:()=>{S.n+=60;render()},
  day:b=>{S.sel=b.dataset.d;render()},
  month:b=>{const [y,m]=S.month.split('-').map(Number),n=iso(new Date(y,m-1+ +b.dataset.n,1)),t=iso(new Date);S.month=n.slice(0,7);S.sel=t.startsWith(S.month)?t:n;render()},
  edit:b=>{const d=docs.get(b.dataset.id);if(d)open({...d,id:b.dataset.id,when:'pick',helps:d.helps||[]})},
  close:()=>$('dlg').close(),
  del:async()=>{const id=form.id,d=docs.get(id);$('dlg').close();if(await drop1(id))toast('Entry deleted',()=>put(id,d))},
  delp:async b=>{const id=form.id;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good';return err(`This deletes ${form.name} and all their entries. It can't be undone.`)}b.disabled=true;for(const [i,d] of [...docs])if(d.who===id&&!await drop1(i)){b.disabled=false;return}if(await drop1(id)){$('dlg').close();pick('me')}},
  own:()=>{$('mine').hidden=!$('mine').hidden;if(!$('mine').hidden)$('n-name').focus()},
  addown:async b=>{const g=new FormData($('form')),name=g.get('nname').trim();if(!name){$('n-name').focus();return}b.disabled=true;const f=read(),id=uid(),d={k:'helper',name,shape:g.get('nshape'),tint:g.get('ntint')};if(await put(id,d)){docs.set(id,d);f.helps.push(id);$('hg').innerHTML=helpGrid(f);$('mine').hidden=true;$('n-name').value='';$('i-helps-'+id)?.focus()}b.disabled=false},
  off:async b=>{const id=b.dataset.id,d={...docs.get(id),off:true};b.disabled=true;if(await put(id,d)){docs.set(id,d);const f=read();f.helps=f.helps.filter(h=>h!==id);$('hg').innerHTML=helpGrid(f);b.remove()}else b.disabled=false},
  undo:()=>{$('toast').hidden=true;undo?.()},
  copy:async()=>{const t=`Poop log for ${who().name}\n\n`+logs().map(e=>`${fmt(e.at,{year:'numeric',month:'short',day:'numeric'})}, ${time(e.at)}: ${e.k==='poop'?`Bristol ${e.type} (${title(e)})`:'Took or did: '+title(e)}${e.note?'. '+e.note:''}`).join('\n');try{await navigator.clipboard.writeText(t);toast('Copied. Paste it into a message or note.')}catch{toast('Copying was blocked in this browser.')}}
};
document.addEventListener('click',e=>{
  if(e.target===$('dlg')){const r=$('dlg').getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom)$('dlg').close();return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(!store&&/^(poop|help|person|edit)$/.test(b.dataset.act))return toast('Still opening your log. Try again in a moment.');
  ACT[b.dataset.act](b);
});
$('dlg').addEventListener('submit',e=>{e.preventDefault();if(e.submitter?.id!=='save'&&document.activeElement===$('n-name'))return;save()});
$('dlg').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='n-name'){e.preventDefault();ACT.addown($('n-add'))}});
$('dlg').addEventListener('change',e=>{if(e.target.name==='when'){const p=e.target.value==='pick';$('f-at').hidden=!p;if(p&&!form.id)$('f-at').value=stamp()}hint()});
$('dlg').addEventListener('close',()=>{form=null});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
render();connect();
}
