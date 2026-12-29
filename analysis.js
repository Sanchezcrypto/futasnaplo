function reportData(days,today,month,focus){
  const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
  const weekday=d=>(new Date(d).getUTCDay()+6)%7
  const sequence=(d,n)=>Array.from({length:n},(_,i)=>shift(d,i))
  const value=(d,k='intake')=>{
    const v=String(days[d]?.[k]??'').trim().replace(',','.')
    return d<=today && v && Number.isFinite(+v)?+v:null
  }
  const sum=a=>a.reduce((x,y)=>x+y,0)
  function stats(dates,k){
    const a=dates.map(d=>value(d,k)).filter(x=>x!==null)
    const n=a.length,mean=n?sum(a)/n:null
    return {n,mean,sd:n>1?Math.sqrt(sum(a.map(x=>(x-mean)**2))/n):null}
  }
  const start=month+'-01'
  const dates=sequence(start,31).filter(d=>d.startsWith(month))
  const points=dates.map(d=>({d,kcal:value(d),...stats(sequence(shift(d,-6),7))}))
  const paired=dates.filter(d=>value(d)>0 && value(d,'protein')!==null)
  const ratio=paired.length?1000*sum(paired.map(d=>value(d,'protein')))/sum(paired.map(d=>value(d))):null
  const mon=shift(focus,-weekday(focus))
  const weeks=[-7,0].map(offset=>{
    const range=sequence(shift(mon,offset),7)
    return {range,fields:['intake','protein','carbs','fat'].map(k=>stats(range,k))}
  })
  return {monthly:['intake','protein','carbs','fat'].map(k=>stats(dates,k)),points,ratio,count:paired.length,all:stats(dates),offset:weekday(start),weeks,
    work:stats(dates.filter(d=>weekday(d)<5)),rest:stats(dates.filter(d=>weekday(d)>=5))}
}

function advanced(days,today,focus){
  const panel=document.getElementById('analytics')
  const current=today.slice(0,7)
  const month=focus.slice(0,7)
  const {monthly,points,all,ratio,count,work,rest,offset,weeks}=reportData(days,today,month,focus)
  const fmt=(v,p=0)=>v==null?'—':v.toLocaleString('hu-HU',{maximumFractionDigits:p})
  const diff=(a,b,p=0)=>a==null||b==null?'—':(a>b?'+':'')+fmt(a-b,p)
  const stamp=d=>d.slice(5).replace('-','.')+'.'
  const title=m=>new Date(m+'-01T12:00').toLocaleDateString('hu-HU',{year:'numeric',month:'long'})
  const selected=points.find(p=>p.d===focus)
  const levels=['#dbe6ff','#adc6ff','#80a5ff','#305bed','#152d87']
  const tile=(name,v,caption)=>`<div><small>${name}</small><strong>${v}</strong><small>${caption}</small></div>`
  const vals=points.filter(p=>p.d<=today&&p.n).map(p=>p.mean)
  const lo=Math.min(...vals),hi=Math.max(...vals)
  const x=i=>3+94*i/(points.length-1)
  const y=v=>hi===lo?50:90-80*(v-lo)/(hi-lo)
  let path='',join=false
  points.forEach(({d,mean},i)=>{
    if(d>today||mean==null){join=false;return}
    path+=(join?'L':'M')+x(i)+' '+y(mean)+' '
    join=true
  })

  const shortDate=d=>new Date(d+'T12:00').toLocaleDateString('hu-HU',{month:'short',day:'numeric'})
  const range=({range:[first,,,,,,last]})=>shortDate(first)+'–'+(first.slice(0,7)===last.slice(0,7)?Number(last.slice(-2))+'.':shortDate(last))
  const counts=weeks.map(w=>w.fields.map(f=>f.n))
  const uniform=counts.every(ns=>ns.every(n=>n===ns[0]))
  const partial=counts.some(ns=>ns.some(n=>n<7))
  const headings=['Előző hét',weeks[1].range.includes(today)?'Ez a hét':'Kiválasztott hét']
  const rows=['Kalória','Fehérje','Szénhidrát','Zsír'].map((name,i)=>{
    const [a,b]=weeks.map(w=>w.fields[i])
    const unit=i?'g':'kcal',precision=i?1:0
    const change=a.n===7&&b.n===7?'<small>Eltérés: '+diff(b.mean,a.mean,precision)+' '+unit+'</small>':''
    const values=[a,b].map((t,k)=>'<td>'+(t.n?fmt(t.mean,precision)+' '+unit:'—')+
      (uniform?'':'<small>'+t.n+'/7 nap</small>')+(k?change:'')+'</td>')
    return '<tr><th scope="row">'+name+'</th>'+values.join('')+'</tr>'
  })
  const comparison='<div class="compare"><h3 id="weekTitle">Heti összehasonlítás</h3>'+
    '<table aria-labelledby="weekTitle"><thead><tr><th scope="col">Napi átlag</th>'+
    weeks.map((w,k)=>'<th scope="col">'+headings[k]+'<small>'+range(w)+'</small></th>').join('')+
    '</tr></thead><tbody>'+(uniform?'<tr class="coverage"><th scope="row">Rögzített napok</th>'+
    counts.map(ns=>'<td>'+ns[0]+' / 7</td>').join('')+'</tr>':'')+rows[0]+
    '</tbody><tbody><tr><th colspan="3" scope="rowgroup">Makrotápanyagok</th></tr>'+rows.slice(1).join('')+
    '</tbody></table><p>'+(uniform?'Az átlagba csak a rögzített napok számítanak bele.':'Az értékek alatt láthatod, hány nap adataiból készült az adott átlag. A gondolatjel hiányzó adatot jelöl.')+
    (partial?' Az eltérés csak akkor látszik, ha az adott sorban mindkét hétre megvan mind a 7 nap.':' Az eltérés az előző hét napi átlagához képest értendő.')+'</p></div>'
  panel.innerHTML=`<details id="moreStats" ${panel.querySelector('#moreStats')?.open?'open':''}><summary>Havi statisztikák és heti összehasonlítás</summary>

    <div class="compare monthly">
    <h3 id="monthTitle">Havi áttekintés – ${title(month)}</h3>
    <table aria-labelledby="monthTitle"><thead><tr><th scope="col">Bevitel</th><th scope="col">Rögzített napok</th><th scope="col">Napi átlag</th></tr></thead>
    <tbody>${monthly.map(({n,mean},i)=>(i===1?'</tbody><tbody><tr><th colspan="3" scope="rowgroup">Makrotápanyagok</th></tr>':'')+
      '<tr><th scope="row">'+['Kalória','Fehérje','Szénhidrát','Zsír'][i]+'</th><td>'+n+' / '+points.filter(p=>p.d<=today).length+'</td><td>'+(n?fmt(mean,i?1:0)+(i?' g':' kcal'):'—')+'</td></tr>').join('')}</tbody></table>
    <p>${shortDate(points[0].d)} – ${shortDate(points.filter(p=>p.d<=today).at(-1)?.d||points.at(-1).d)} között csak a kitöltött napokból számolunk átlagot. A beírt nulla is számít.</p>
    <details class="extra" ${panel.querySelector(".extra")?.open?"open":""}><summary>Kalóriabevitel ingadozása és fehérjearány</summary>
    <p><b>${all.sd==null?'Legalább két nap adata szükséges.':'A napi bevitel szórása '+fmt(all.sd)+' kcal.'}</b> Minél kisebb a szórás, annál egyenletesebb a napi beviteled.</p>
    <p>${count?'1000 kcal-ra átlagosan <b>'+fmt(ratio,1)+' g fehérje</b> jutott. '+count+' olyan napot vettünk figyelembe, amikor a bevitel pozitív volt, és a fehérjét is megadtad.':'A fehérjearányhoz ugyanazon a napon kell megadnod a fehérjét és a nullánál nagyobb kalóriabevitelt.'}</p></details></div>
    <div class="reportSplit"><div><h3>Hétköznap és hétvége</h3>
    <table class="weekend"><thead><tr><th>Időszak</th><th>Rögzített napok</th><th>Napi átlag</th></tr></thead><tbody>
    ${[work,rest].map((s,i)=>'<tr><th scope="row">'+(i?'Hétvége':'Hétköznap')+'</th><td>'+s.n+'</td><td>'+(s.n?fmt(s.mean)+' kcal':'—')+'</td></tr>').join('')}</tbody></table>
    <p>${work.n&&rest.n?(Math.round(rest.mean-work.mean)===0?'A két napi átlag kerekítve azonos.':'Hétvégén naponta átlagosan <b>'+fmt(Math.abs(rest.mean-work.mean))+' kcal-val '+(rest.mean>work.mean?'többet':'kevesebbet')+'</b> ettél, mint hétköznap.'):'Az összehasonlításhoz hétköznapi és hétvégi kalóriaadat is kell.'}</p></div>
    <div><h3>7 napos kalóriaátlag</h3>
    <p>${shortDate(new Date(Date.parse(focus)-6*86400000).toISOString().slice(0,10))} – ${shortDate(focus)}</p>
    <strong>${selected.n?fmt(selected.mean)+' kcal/nap':'Nincs adat'}</strong>
    <small>A 7 napból ${selected.n} napon rögzítettél kalóriát.</small>
    ${vals.length?`<div class="trend"><small>${fmt(hi)}</small><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Mozgóátlag a hónap napjain, kcal"><path d="${path}" fill="none" stroke="#08736b" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>${points.map((p,i)=>p.d<=today&&p.n?`<i class="${p.d===focus?'chosen':''}" style="left:${x(i)}%;top:${y(p.mean)}%" title="${p.d} · ${fmt(p.mean)} kcal"></i>`:'').join('')}<small>${fmt(lo)}</small></div>`:'<p>Nincs adat a grafikonhoz.</p>'}

    <small>Minden pont az adott nap és az előző 6 nap átlagát mutatja. A Naplóban másik napot is választhatsz.</small></div></div>
    ${comparison}</details>`
  if(month>current)panel.querySelector('#moreStats').remove()
}
const moveDate=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const budapest=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Budapest'})
let span=0, monthOpen=false, calendarPage=''
function selectDay(d){
 if(!d||d===loadedDate&&dayDirty)return
 if(d!==loadedDate){
   if((dayDirty||weekDirty)&&!confirm('A nem mentett módosítások elvesznek. Váltasz másik napra?'))return
   dateField.value=d
   loadDay()
 }
 monthOpen=false
 renderAnalysis(state.days,budapest())
}
function renderAnalysis(days,today){
 const panel=document.querySelector('#analysis'),d=dateField.value||today,m=Goals.model(state,today)
 const entry=days[d]||{},r=m.row(d),multi=span!==0
 const fmt=n=>n==null?'—':n.toLocaleString('hu-HU',{maximumFractionDigits:1})
 const date=(day,opts)=>dateFrom(day).toLocaleDateString('hu-HU',opts)
 const label=day=>date(day,{month:'short',day:'numeric'})
 const range=Goals.period(d,span), rows=range.filter(x=>x<=today).map(x=>m.row(x))
 function measure(i){
   if(!multi)return [r.v[i],r.t[i],r.v[i]==null?0:1]
   const a=rows.filter(x=>x.v[i]!=null)
   const avg=k=>a.length&&a.every(x=>x[k][i]!=null)?a.reduce((s,x)=>s+x[k][i],0)/a.length:null
   return [avg('v'),avg('t'),a.length]
 }
 const [food,limit,count]=measure(0),diff=food==null||limit==null?null:Math.round(limit-food)
 const progress=limit&&food!=null?Math.min(1,food/limit):0
 const page=monthOpen?calendarPage:d.slice(0,7)
 const week=Goals.period(d,1)
 const dates=monthOpen?Goals.period(page+'-01',2):week
 const names=['H','K','Sze','Cs','P','Szo','V']
 const calendar=dates.map((x,i)=>{
   const a=days[x]||{}, logged=a.intake!==undefined&&String(a.intake).trim()!==''
   return `<button data-date="${x}" aria-label="${x}${logged?', '+fmt(m.row(x).v[0])+' kcal':''}${hasRun(a)?', futás':''}" aria-pressed="${x===d}" class="${x===today?'today':''}" style="${!i&&monthOpen?'grid-column:'+((dateFrom(x).getDay()+6)%7+1):''}">${monthOpen?'':'<small>'+names[i]+'</small>'}<b>${+x.slice(-2)}</b><span>${logged?'<i></i>':''}${hasRun(a)?'<i class="ran"></i>':''}</span></button>`
 }).join('')
 const macros=['Fehérje','Szénhidrát','Zsír'].map((name,j)=>{
   const [v,t,n]=measure(j+1),gap=v==null||!t?null:+(t-v).toFixed(1)
   const hint=gap==null?(v==null?'Nincs adat':'Nincs cél'):gap===0?'Cél elérve':fmt(Math.abs(gap))+' g'+(gap<0?' a cél felett':multi||d<today?' a cél alatt':j?' maradt':' a célig')
   return `<div class="macro m${j}"><div class="row"><b>${name}</b><span><strong>${fmt(v)}</strong> / ${fmt(t)} g</span></div><div class="track"><i style="width:${t?Math.min(100,100*v/t):0}%"></i></div><small class="${gap<0?'over':''}">${hint}${multi?' · '+n+' nap':''}</small></div>`
 }).join('')
 const pairs=rows.filter(x=>x.actual!=null),est=pairs.filter(x=>x.manual==null).length
 const net=pairs.length?Math.round(pairs.reduce((s,x)=>s+x.actual,0)):null
 const consumed=pairs.reduce((s,x)=>s+x.v[0],0),burned=pairs.reduce((s,x)=>s+x.burn,0)
 const balance=net==null?`<p>${!multi&&r.manual!=null?'Égetés: '+fmt(r.manual)+' kcal. ':''}${multi?'Nincs olyan nap, ahol a bevitel és az égetés is ismert.':food==null?'A bevitel '+(r.manual==null?'és az égetés ':'')+'rögzítése után számolható.':'A napi égetés még hiányzik.'}</p>`:
 `<div class="row"><strong>${Goals.balanceLabel(net)}</strong><strong>${fmt(Math.abs(net))} kcal</strong></div><p>${fmt(consumed)} kcal bevitel · ${fmt(burned)} kcal égetés</p>${multi?'<small>'+pairs.length+' nap összesen</small>':''}${est?'<small> Becsült égetés'+(multi?' '+est+' napon':'')+'</small>':''}`
 const title=d===today?'Ma':d===moveDate(today,-1)?'Tegnap':date(d,{weekday:'long'})
 const note=multi?label(range[0])+' – '+label(range.at(-1)):''
 const rings=Array.from({length:6},(_,i)=>`<rect x="${i*8}" y="${i*8}" rx="${103-i*8}" width="${402-i*16}" height="${206-i*16}"/>`).join('')
 const active=range.filter(x=>hasRun(days[x]||{}))
 panel.innerHTML=`
 <div class="topline row"><div><small>${date(d,{year:'numeric',month:'long',day:'numeric'})}</small><h2>${title}</h2></div><button id="editSelected"><span>${days[d]?'Szerkesztés':'+ Bejegyzés'}</span></button></div>
 <div class="calendar">
 <div class="row"><button class="soft" id="prev" aria-label="Előző ${monthOpen?'hónap':'hét'}">‹</button>
 <button class="monthBtn" id="monthBtn" aria-expanded="${monthOpen}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v6m8-6v6"/></svg>${date(page+'-01',{year:'numeric',month:'long'})} ${monthOpen?'⌃':'⌄'}</button>
 <button class="soft" id="next" aria-label="Következő ${monthOpen?'hónap':'hét'}">›</button></div>
 ${monthOpen?'<div class="dates">'+names.map(x=>'<small>'+x+'</small>').join('')+'</div>':''}
 <div class="dates">${calendar}</div>
 <div class="legend"><i></i>Bevitel<i class="ran"></i>Futás${d!==today||monthOpen?'<button id="resetDay">Ma</button>':''}</div></div>
 <div class="periods" aria-label="Összesítés időszaka">${['Nap','Heti átlag','Havi átlag'].map((l,i)=>'<button aria-pressed="'+(span===i)+'">'+l+'</button>').join('')}</div>
 ${multi?'<p class="note">'+note+' · Napi átlagok a kitöltött napokból</p>':''}
 <div class="dashboard" aria-live="polite">
 <div class="hero"><svg class="lanes" aria-hidden="true" viewBox="-4 -4 410 214" fill="none" stroke="currentColor" stroke-width="1.5">${rings}</svg>
 <div class="eyebrow">${multi?'Átlagos napi bevitel':'Kalóriabevitel'}</div>
 <div class="big">${food==null?'—':fmt(Math.round(food))} <span>kcal</span></div>
 <div class="budget">${multi?count+' nap · ':''}Keret ${limit?fmt(Math.round(limit))+' kcal':'—'}</div>
 <div class="track"><i style="width:${progress*100}%;background:${diff<0?'#ffb585':'#bdf595'}"></i></div>
 <div class="left">${diff==null?(food==null?'Még nincs bejegyzés':'Nincs megadott keret'):diff===0?'Pontosan a keretben':fmt(Math.abs(diff))+' kcal '+(diff<0?'a keret felett':multi||d<today?'a keret alatt':'maradt')}</div></div>
 <div class="card nutrients"><div class="row"><h3>${multi?'Napi átlagok':'Makrók'}</h3><small>Bevitel / cél</small></div>${macros}</div>
 <div class="card net"><h3>${multi?'Időszaki':'Napi'} energiaegyenleg</h3>${balance}${!multi&&r.manual==null&&d<=today?'<button class="textBtn" id="addBurn">Égetés megadása →</button>':''}</div>
 <div class="card movement"><h3>Mozgás</h3>${multi?'<b>'+active.length+' futónap</b>':Goals.dailyMovement(entry,r)||'<p>'+(entry.activity?'Aktivitás feljegyezve':'Még nincs rögzített edzés.')+'</p>'}${!multi?'<button class="textBtn" id="addRun">Edzés '+(hasRun(entry)?'szerkesztése':'rögzítése')+' →</button>':''}</div>
 </div>
 ${!multi&&entry.food?'<details class="card list"><summary>Ételek és italok</summary><p></p></details>':''}
 <details class="card weight"><summary>Testsúly <span>${m.weights.filter(x=>x.d<=d).length?'Utolsó mérés · '+fmt(m.weights.filter(x=>x.d<=d).at(-1).w)+' kg':'Nincs mérés'}</span></summary>${Goals.weight(m,d)}</details>`
 const find=s=>panel.querySelector(s)
 if(find('.list p'))find('.list p').textContent=entry.food
 find('#editSelected').onclick=()=>openEntry(d)
 if(find('#addBurn'))find('#addBurn').onclick=()=>{openEntry(d);dayForm.elements.burn.focus()}
 if(find('#addRun'))find('#addRun').onclick=()=>{openEntry(d);document.querySelector('#movement').open=true;dayForm.elements.laps.focus()}
 panel.querySelectorAll('[data-date]').forEach(x=>x.onclick=()=>{span=0;selectDay(x.dataset.date)})
 panel.querySelectorAll('.periods button').forEach((x,i)=>x.onclick=()=>{span=i;renderAnalysis(days,today)})
 find('#monthBtn').onclick=()=>{monthOpen=!monthOpen;calendarPage=d.slice(0,7);renderAnalysis(days,today)}
 if(find('#resetDay'))find('#resetDay').onclick=()=>{span=0;selectDay(today)}
 function change(n){
   if(!monthOpen)return selectDay(moveDate(d,n*7))
   const a=new Date(page+'-01');a.setUTCMonth(a.getUTCMonth()+n)
   calendarPage=a.toISOString().slice(0,7);renderAnalysis(days,today)
 }
 find('#prev').onclick=()=>change(-1)
 find('#next').onclick=()=>change(1)
 Goals.editor(m,today)
 advanced(days,today,d)
}
