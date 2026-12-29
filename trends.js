let trendSpan=1,trendDate='',macroMode=false
const enabled=new Set([3,4,5])
function trendStats(model,dates,today){
 const days=dates.filter(d=>d<=today).map(d=>model.row(d))
 const paired=days.filter(r=>r.v[0]!=null&&r.burn!=null)
 const avg=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null
 const items=[0,-1,-2,1,2,3].map(k=>{
   const source=k===-2?paired:days.filter(r=>k===-1?r.burn!=null:r.v[k]!=null)
   const values=source.map(r=>k===-2?r.v[0]-r.burn:k===-1?r.burn:r.v[k])
   const goals=k<0?[]:source.map(r=>r.t[k])
   return {n:source.length,value:avg(values),goal:goals.length&&goals.every(v=>v!=null)?avg(goals):k>=0&&dates.length===1?model.row(dates[0]).t[k]:null,
    estimates:k<0?source.filter(r=>r.manual==null).length:0}
 })
 return {dates,items,elapsed:days.length}
}
function nutrition(){
const box=document.getElementById('nutri'),today=budapest(),model=Goals.model(state,today)
const focus=trendDate||dateField.value||today
const weekly=trendSpan===1,monthly=trendSpan===2
const period=d=>Goals.period(d,trendSpan)
const start=d=>period(d)[0]
const shift=(d,i)=>monthly?moveDate(start(d),i<0?-1:period(d).length):moveDate(d,i*(weekly?7:1))
const fmtN=n=>n.toLocaleString('hu-HU',{maximumFractionDigits:1})
const labels=['Bevitel','Égetés','Egyenleg','Fehérje','Szénhidrát','Zsír']
const unitOf=j=>j<3?' kcal':' g'
const fmt=(v,j)=>v==null?'—':j===2?fmtN(Math.abs(v))+' kcal '+Goals.balanceLabel(-v).toLowerCase():fmtN(v)+unitOf(j)
const short=d=>dateFrom(d).toLocaleDateString('hu-HU',{month:'short',day:'numeric'})
const range=d=>monthly?dateFrom(d).toLocaleDateString('hu-HU',{year:'numeric',month:'long'}):weekly?d.slice(0,4)+'. '+short(d)+' – '+(moveDate(d,6).slice(0,4)!==d.slice(0,4)?moveDate(d,6).slice(0,4)+'. ':'')+short(moveDate(d,6)):d.slice(0,4)+'. '+short(d)
const key=start(focus),previous=start(shift(key,-1)),next=start(shift(key,1))
const stats=d=>trendStats(model,period(d),today)
const current=stats(key),before=stats(previous)
const {items,elapsed}=current
const datesSet=new Set([key,start(today)])
for(const d of Object.keys(state.days))if(d<=today&&/^\d{4}-\d\d-\d\d$/.test(d)&&(trendSpan||Math.abs(Date.parse(d)-Date.parse(key))<=31*86400000))datesSet.add(start(d))
if(!trendSpan)for(let i=-30;i<=0;i++)datesSet.add(moveDate(key,i))
const dates=[...datesSet].sort(),all=dates.map(stats)
const rows=all.map(a=>a.items.map(t=>t.value)),targets=all.map(a=>a.items.map(t=>t.goal))
const estimated=i=>all[i].items[1].estimates>0
const delta=(a,b,j)=>a==null||b==null?'—':(a-b>=0.05?'+':'')+fmtN(Math.round((a-b)*10)/10)+unitOf(j)
const subtitle=trendSpan?'Napi átlagok':'Napi adatok'
const coverage=t=>trendSpan?t.n+' / '+(elapsed||current.dates.length)+' nap':t.n?'Rögzítve':'Nincs adat'
const [food,burn,net]=items
const gap=food.value!=null&&food.goal!=null?food.value-food.goal:null
const explain=gap==null?'':Math.abs(gap)<.05?'A bevitel megegyezett a céllal.':`A bevitel ${trendSpan?'naponta átlagosan ':''}<b>${fmtN(Math.abs(gap))} kcal-val</b> a cél ${gap>0?'felett':'alatt'} volt.`
const heading=`<div class="tHead"><h2>Trendek</h2><div class="switches" role="group" aria-label="Időszak">${['Nap','Hét','Hónap'].map((l,i)=>`<button data-period="${i}" aria-pressed="${i===trendSpan}">${l}</button>`).join('')}</div></div>
<div class="tNav"><button data-step="-1">Előző</button><div><h3>${range(key)}</h3><small>${subtitle}${elapsed<current.dates.length?(elapsed?' · eddig':' · jövőbeli időszak'):''}</small></div><button data-step="1" ${next>start(today)?'disabled':''}>Következő</button></div>
<div class="tPick"><input aria-label="Dátum kiválasztása" type="date" value="${focus}" max="${today}"><button data-today>${['Ma','Ez a hét','Ez a hónap'][trendSpan]}</button></div>`
const balance=net.value==null?'Nincs egyenleg':fmt(net.value,2)
const hero=`<div class="tHero" aria-live="polite"><div><span>${trendSpan?'Átlagos napi egyenleg':'Napi egyenleg'}</span><strong>${balance}</strong>
<small>${net.n? (trendSpan?net.n+' nap bevitele és égetése alapján':'Bevitel és égetés alapján')+(net.estimates?' · '+net.estimates+' becsült égetéssel':''):'Ugyanarra a napra bevitel és égetés is kell.'}</small></div>
${[food,burn].map((t,j)=>`<div>${labels[j]}<strong>${fmt(t.value,j)}</strong><small>${!trendSpan&&t.estimates?'Becsült érték':coverage(t)+(t.estimates?' · ebből '+t.estimates+' becsült':'')}</small></div>`).join('')}</div>
${net.n&&(net.n!==food.n||net.n!==burn.n)?'<p>Eltérő számú napra van adat. Az egyenlegben csak azok a napok szerepelnek, ahol mindkét érték megvan.</p>':''}`
const metrics=[0,3,4,5]
const goals=`<h3>${trendSpan?'Napi átlag és cél':'Bevitel és cél'}</h3>${explain?'<p>'+explain+'</p>':''}
<div class="tGoals">${metrics.map(j=>{
 const t=items[j],pct=t.goal&&t.value!=null?Math.min(100,t.value/t.goal*80):null
 return `<div class="tMetric"><div><b>${labels[j]}</b>${trendSpan?'<small>'+coverage(t)+'</small>':''}</div>
 <div><strong>${fmt(t.value,j)}</strong><small>${t.goal==null?'—':'Cél '+fmt(t.goal,j)}</small></div>
 <div class="tBar">${pct==null?'':`<i style="width:${pct}%"></i>`}</div>
 <div>${delta(t.value,t.goal,j)}<small>Eltérés</small></div></div>`
}).join('')}</div><small>A függőleges vonal a cél. A plusz a cél feletti, a mínusz az alatti mennyiséget jelzi. Az üres napok kimaradnak, a beírt nulla számít.</small>`
const comp=`<details class="tComp"><summary>Összehasonlítás ${['az előző nappal','az előző héttel','az előző hónappal'][trendSpan]}</summary>
<p>${range(previous)} és ${range(key)}</p><table><thead><tr><th>${trendSpan?'Napi átlag':'Adat'}</th><th>Előző</th><th>Kiválasztott</th></tr></thead><tbody>${[0,1,2,3,4,5].map(j=>{
const a=before.items[j],b=items[j],full=a.n===before.dates.length&&b.n===current.dates.length
return `<tr><th scope="row">${labels[j]}</th>${[a,b].map((t,k)=>`<td>${fmt(t.value,j)}${trendSpan?`<small>${t.n}/${k?current.dates.length:before.dates.length} nap</small>`:''}${t.estimates?'<small>Becsléssel</small>':''}${k&&full&&j!==2?'<small class="tDiff">'+delta(b.value,a.value,j)+'</small>':''}</td>`).join('')}</tr>`
}).join('')}</tbody></table><small>Az eltérést csak két teljes adatsornál írjuk ki. A hiányzó adat jele „—”. A nulla beleszámít az átlagba.</small></details>`

const w=Math.max(340,box.clientWidth-40,(weekly?132:monthly?94:60)*rows.length+48),step=(w-48)/rows.length
const series=macroMode?[...enabled].sort():[0,1]
const colors=['#08736b','#c54816','','#08736b','#6263b6','#b15b17']
const peak=Math.max(0,...rows.flatMap(r=>series.map(j=>r[j])))
const limit=Math.max(peak,...targets.flatMap(r=>series.map(j=>r[j])))
const unit=macroMode?(limit<=40?10:limit<=100?20:limit<=200?40:100):1000
const top=Math.max(unit,Math.ceil(limit/unit)*unit)
const toggle='<div class="switches" role="group" aria-label="Diagram nézete">'+['Kalória','Makrók'].map((l,i)=>'<button type="button" data-mode="'+i+'" aria-pressed="'+(Boolean(i)===macroMode)+'">'+l+'</button>').join('')+'</div>'
const legend=macroMode?'<div class="lines">'+[3,4,5].map((j,i)=>'<button type="button" data-line="'+j+'" aria-pressed="'+enabled.has(j)+'" style="color:'+colors[j]+';--tint:'+colors[j]+'10">'+['●','◆','■'][i]+' '+labels[j]+'</button>').join('')+'<small>gramm (g)</small></div>':"<h3><span style=\"color:#08736b\">● Bevitel</span> &nbsp; <span style=\"color:#c54816\">◆ Égetés</span> · kcal"+(dates.some((_,i)=>estimated(i))?" · ◇ becsléssel":"")+"</h3>"
const x=i=>48+step*(i+.5),y=v=>150-v/top*134
let svg=''
for(let j=0;j<=4;j++){let v=top*j/4;svg+='<text x="0" y="'+(y(v)+4)+'" font-size="12">'+v+'</text><path stroke="#dbe4df" d="M44 '+y(v)+'H'+w+'"/>'}
for(const j of series){
 let path=''
 targets.forEach((t,i)=>{
   if(t[j]==null)return
   const contiguous=i&&targets[i-1][j]!=null&&start(shift(dates[i-1],1))===dates[i]
   path+=(contiguous?'V'+y(t[j]):'M'+(x(i)-step/2)+' '+y(t[j]))+'H'+(x(i)+step/2)
 })
 if(path)svg+='<path d="'+path+'" stroke="'+colors[j]+'" fill="none" stroke-width="2" stroke-dasharray="6 5" opacity=".8"/>'
}
const goalKey=targets.some(t=>series.some(j=>t[j]!=null))?'<small class="goalKey">Szaggatott vonal · '+(trendSpan?'napi célok átlaga':'napi cél')+'</small>':''
for(let j of series)rows.forEach((r,i)=>{
if(r[j]==null)return
let color=colors[j]
if(i&&rows[i-1][j]!=null&&start(shift(dates[i-1],1))===dates[i])svg+='<path stroke="'+color+'" stroke-width="2.5" d="M'+x(i-1)+' '+y(rows[i-1][j])+'L'+x(i)+' '+y(r[j])+'"/>'
svg+='<g '+(j===1&&estimated(i)?'stroke="'+color+'" stroke-width="2" fill="white"':'fill="'+color+'"')+' transform="translate('+x(i)+' '+y(r[j])+')">'+(j===5?'<rect x="-5" y="-5" width="10" height="10"/>':j===1||j===4?'<rect x="-4" y="-4" width="8" height="8" transform="rotate(45)"/>':'<circle r="6"/>')+'</g>'
})
const label=d=>weekly?short(d)+'–'+short(moveDate(d,6)):monthly?d.slice(0,7).replace('-','.'):d.slice(5).replace('-','.')
const chosen=dates.indexOf(key)
const chart=`<div class="tHead"><h3>${['Napi értékek','Heti átlagok','Havi átlagok'][trendSpan]}</h3>${toggle}</div>${legend}${goalKey}
<div class="scroll"><div class="plot" style="width:${w}px"><svg width="${w}" height="165" aria-hidden="true">${svg}</svg>${dates.map((d,i)=>`<button data-day="${i}" aria-label="${range(d)}" aria-pressed="${d===key}" class="${d===key?'chosen':''}" style="left:${x(i)-step/2}px;width:${step}px">${label(d)}</button>`).join('')}</div></div>
<small>Válassz időszakot a grafikonon a fenti összefoglalóhoz.</small>`
const table=`<details class="tData"><summary>Adatok táblázatban</summary><div class="scroll"><table><thead><tr><th>Időszak</th>${labels.map(l=>'<th>'+l+'</th>').join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr class="${chosen===i?'chosen':''}"><th><button data-day="${i}">${range(dates[i])}</button></th>${r.map((v,j)=>`<td>${fmt(v,j)}${all[i].items[j].estimates?' *':''}${trendSpan?'<small>'+all[i].items[j].n+' nap</small>':''}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div><small>— Nincs adat. * Becsült égetést is tartalmaz.</small></details>`
const open=[...box.querySelectorAll('details[open]')].map(e=>e.className)
box.innerHTML=heading+hero+goals+comp+chart+table
for(const c of open)box.querySelector('.'+c).open=true
box.querySelector('.scroll').scrollLeft=x(chosen)-box.clientWidth/2
const panel=document.getElementById('analytics')
panel.hidden=!monthly||focus>today
if(monthly&&focus<=today)advanced(state.days,today,focus)
function update(d,selector){
 trendDate=d>today?today:d
 nutrition()
 if(selector)box.querySelector(selector)?.focus({preventScroll:true})
}
box.querySelector('input').onchange=e=>{if(e.target.value&&e.target.validity.valid)update(e.target.value,'input')}
box.querySelector('[data-today]').onclick=()=>update(today,'[data-today]')
box.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>update(b.dataset.step==='1'?next:previous,'[data-step="'+b.dataset.step+'"]'))
box.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{
 trendSpan=+b.dataset.period
 update(focus,'[data-period="'+trendSpan+'"]')
})
box.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{
 update(dates[+b.dataset.day],'.plot .chosen')
 box.scrollIntoView({block:'start'})
})
box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{macroMode=b.dataset.mode==='1';update(focus,'[data-mode="'+b.dataset.mode+'"]')})
box.querySelectorAll('[data-line]').forEach(b=>b.onclick=()=>{
 const id=+b.dataset.line
 if(!enabled.has(id))enabled.add(id)
 else if(enabled.size>1)enabled.delete(id)
 else [3,4,5].forEach(k=>enabled.add(k))
 update(focus,'[data-line="'+id+'"]')
})
}
