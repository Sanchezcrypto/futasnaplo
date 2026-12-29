const Goals=(()=>{
 const keys=['intake','protein','carbs','fat'], labels=['Kalóriabevitel','Fehérje','Szénhidrát','Zsír']
 const schedule={through:(new Date().getFullYear()+1)+'-12-31'}
 const colors=['#08736b','#8247ce','#e46b19']
 const day=86400000, shift=(d,i)=>new Date(Date.parse(d)+i*day).toISOString().slice(0,10)
 const num=x=>x==null||String(x).trim()===''||!Number.isFinite(+String(x).replace(',','.'))||+String(x).replace(',','.')<0?null:+String(x).replace(',','.')
 const fmt=(n,p=1)=>n==null?'—':n.toLocaleString('hu-HU',{maximumFractionDigits:p})
 const sum=(a,f)=>a.length?+a.reduce((s,x)=>s+f(x),0).toFixed(6):null
 const avg=(a,f)=>a.length?sum(a,f)/a.length:null
 const clamp=x=>Math.min(100,Math.max(0,x||0))
 const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d
 function period(d,i){
   const start=i===2?d.slice(0,7)+'-01':i===1?shift(d,-((new Date(d).getUTCDay()+6)%7)):d
   return Array.from({length:[1,7,31][i]},(_,j)=>shift(start,j)).filter(x=>i!==2||x.slice(0,7)===d.slice(0,7))
 }
 function model(data,today){
   const versions=Object.keys(data.goalHistory||{}).filter(valid).sort()
   const plan=data.initialPlan
   const first=[plan?.since,...Object.keys(data.days)].filter(valid).sort()[0]
   const base=d=>plan && d>=first ? plan.values : {}
   const profile=d=>data.goalHistory?.[versions.findLast(x=>x<=d)]||data.goals||base(d)
   const weights=Object.keys(data.days).filter(d=>valid(d)&&d<=today&&num(data.days[d].weight)>0).sort().map(d=>({d,w:num(data.days[d].weight)}))
   function row(d,g=profile(d)){
     const w=weights.findLast(x=>x.d<=d)?.w
     const b=w&&num(g.height)&&num(g.age)&&['m','f'].includes(g.sex)?10*w+6.25*g.height-5*g.age+(g.sex==='m'?5:-161):null
     const bmr=b>0?b:null,tdee=num(g.maintenance)||(bmr&&num(g.activity)?Math.round(bmr*g.activity):null)
     const a=data.days[d]||{}, manual=num(a.burn),burn=manual??(d<today?tdee:null)
     const v=keys.map(k=>num(a[k])),t=keys.map(k=>num(g[k])||null)
     if(!t[0]&&g.auto==='on')t[0]=tdee
     const ratios=keys.slice(1).map(k=>num(g[k+'Pct']))
     if(t[0]&&ratios.every(x=>x>0)&&sum(ratios,x=>x)===100){
       ratios.forEach((pct,i)=>{t[i+1]??=+(t[0]*pct/100/[4,4,9][i]).toFixed(1)||null})
     }
     // Keep explicit and percentage-based targets. Fill only missing fields,
     // walking backwards so a later plan never changes an earlier day.
     if(t.includes(null)){
       const inherit=source=>keys.forEach((k,i)=>{t[i]??=num(source?.[k])||null})
       for(let i=versions.length-1;i>=0&&t.includes(null);i--){
         if(versions[i]<=d)inherit(data.goalHistory[versions[i]])
       }
       inherit(data.goals)
       inherit(base(d))
     }
     return {d,v,t,bmr,tdee,manual,burn,actual:burn!=null&&v[0]!=null?burn-v[0]:null,plan:tdee&&t[0]?tdee-t[0]:null}
   }
   return {versions,profile,weights,row}
 }
 function bar(p,color,mark=false){
   return '<div class="goalBar'+(mark?' weightBar':'')+(p==null?' empty':'')+'"><i style="width:'+clamp(p)+'%;background:'+color+'"></i></div>'
 }
 function warning(t){
   if(t.some(x=>x==null))return ''
   const delta=+(4*t[1]+4*t[2]+9*t[3]-t[0]).toFixed(4)
   return delta?'<small class="notice">Makrócélok eltérése a kerettől · '+(delta>0?'+':'')+fmt(delta)+' kcal</small>':''
 }
 function balanceLabel(v){
   if(v==null)return 'Egyenleg'
   return v>0?'Deficit':v<0?'Többlet':'Egyensúly'
 }
 function trend(weights,d,target){
   const a=weights.filter(x=>x.d<=d&&x.d>=shift(d,-55)),last=a.at(-1)
   const mean=avg(a.filter(x=>x.d>=shift(d,-6)),x=>x.w)
   if(a.length<3||last.d<shift(d,-14)||last.d<shift(a[0].d,7))return {mean}
   const time=x=>(Date.parse(x.d)-Date.parse(last.d))/day
   const mx=avg(a,time),my=avg(a,x=>x.w)
   const xx=sum(a,x=>(time(x)-mx)**2),yy=sum(a,x=>(x.w-my)**2),xy=sum(a,x=>(time(x)-mx)*(x.w-my))
   const slope=xy/xx,days=Math.ceil((target-my)/slope+mx-1e-6)
   const eta=target&&a.length>=5&&last.d>=shift(a[0].d,14)&&xy*xy/(xx*yy)>=.6&&slope*(target-last.w)>0&&days>0&&days<=730&&shift(last.d,days)>d?shift(last.d,days):null
   return {mean,rate:+(slope*7).toFixed(6),eta}
 }
 function weight(m,d){
   const g=m.profile(d),a=m.weights.filter(x=>x.d<=d),last=a.at(-1),w=last?.w,start=num(g.start)||a[0]?.w,target=num(g.target)||null
   const {mean,rate,eta}=trend(a,d,target)
   const ready=!!(w&&target&&start),dir=Math.sign(start-target)
   const p=ready?(dir?100*(start-w)/(start-target):w===target?100:null):null
   const reached=ready&&(dir?(w-target)*dir<=0:w===target)
   const kg=x=>fmt(x)+' kg'
   return '<div class="weightGoal"><div class="goalPair"><h3>Testsúlycél</h3><b>'+(p!=null?fmt(p)+'%':'')+'</b></div><div class="goalPair"><strong>'+kg(w)+'</strong><small>Utolsó mérés · '+(last?.d||'—')+'</small></div>'+
    bar(p,'#08736b',true)+'<div class="goalPair"><span>Kezdés · '+kg(start)+'</span><span>Cél · '+kg(target)+'</span></div>'+
    '<div class="weightFacts">'+(start&&w?'<div>'+(start>=w?'Fogyás':'Gyarapodás')+'<b>'+kg(Math.abs(start-w))+'</b></div>':'')+
    (ready?'<div>'+(reached?(w===target?'Cél elérve':'Célon túl'):(dir?'Hátralévő':'Eltérés'))+'<b>'+kg(Math.abs(w-target))+'</b></div>':'')+
    '<div>7 napos átlag<b>'+kg(mean)+'</b></div><div>Trend<b>'+(rate>0?'+':'')+fmt(rate,2)+' kg/hét</b></div></div>'+
    (valid(g.deadline)?'<small>Tervezett céldátum · '+g.deadline+'</small>':'')+
    (!reached&&eta&&dir?'<small>Becsült célelérés · '+eta+'</small>':'')+'</div>'
 }

 let dirty=false
 function editor(m,d){
   const form=document.querySelector('#profile form')
   if(dirty)return
   const g=m.profile(d),a=m.weights.filter(x=>x.d<=d)
   const input=(key,title,step=.1)=>'<label>'+title+'<input type="number" name="'+key+'" min="'+step+'" step="'+step+'"></label>'
   const firstDay=[d,state.initialPlan?.since,...Object.keys(state.days),...m.versions].filter(valid).sort()[0]
   form.innerHTML=input('start','Kezdősúly (kg)')+'<label>Aktuális testsúly (kg)<input readonly value="'+fmt(a.at(-1)?.w)+'"></label>'+input('target','Célsúly (kg)')+
     keys.map((k,i)=>input(k,['Napi beviteli cél (kcal)','Napi fehérjecél (g)','Napi szénhidrátkeret (g)','Napi zsírkeret (g)'][i],i?.1:1)).join('')+
     (firstDay<d?'<label class="retro"><input type="checkbox" id="retroGoals">A megadott kalória- és makrócélok alkalmazása a korábbi napokra is</label>':'')+
     '<button>Célok mentése</button><small id="goalStatus" role="status"></small><button type="reset" class="secondary" hidden>Elvetés</button>'
   const f=form.elements,msg=form.querySelector('#goalStatus'),reset=form.querySelector('[type=reset]')
   const retro=form.querySelector('#retroGoals')
   const t=m.row(d).t
   keys.forEach((k,i)=>f[k].value=t[i]??'')
   f.start.value=g.start||a[0]?.w||''
   f.target.value=g.target||''
   function preview(){
     const values=keys.map(k=>num(f[k].value))
     msg.innerHTML=(dirty?'Nincs mentve · ':'')+(retro?.checked?'Kalória- és makrócélok visszamenőleg · '+firstDay:'Módosítások a mentés napjától · '+d)+warning(values)
     reset.hidden=!dirty
   }
   preview()
   form.oninput=()=>{dirty=true;preview()}
   form.onreset=e=>{e.preventDefault();dirty=false;renderHistory()}
   form.onsubmit=e=>{
     e.preventDefault()
     const values={...g,...Object.fromEntries(new FormData(form)),auto:'',proteinPct:'',carbsPct:'',fatPct:''}
     const effective=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Budapest'})
     const goalHistory={...state.goalHistory,[effective]:values}
     if(retro?.checked){
       const targets=Object.fromEntries(keys.filter(k=>values[k]!=='').map(k=>[k,values[k]]))
       for(const date of new Set([firstDay,...m.versions])){
         if(date<effective)goalHistory[date]={...m.profile(date),...targets}
       }
     }
     if(save({...state,goalHistory},'Célok elmentve.',msg)){
       dirty=false;renderHistory();renderWeek(false);go("reports")
     }
   }
 }
 function dailyMovement(entry,row){
   const running=hasRun(entry)
   if(!running&&num(entry.exercise)==null)return ''
   const parts=[]
   if(running){
     const note=String(entry.activity||'').split('\n').find(line=>/futás|margit[- ]?sziget/i.test(line))||''
     const km=note.match(/\b(\d+(?:[.,]\d+)?)\s*km\b/i)?.[1]
     const pace=note.match(/(\d+:[0-5]\d)\s*(?:perc)?\/km/i)?.[1]
     const pulse=note.match(/(\d{2,3})\s*(?:bpm|\/perc)/i)?.[1]
     const laps=String(entry.laps||'').trim().split(/\s+/).filter(t=>/^\d+:[0-5]\d$/.test(t))
     const seconds=laps.reduce((s,t)=>s+Number(t.split(':')[0])*60+Number(t.slice(-2)),0)
     const duration=seconds?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):''
     const stats=[km&&fmt(num(km),2)+' km',duration,num(entry.run)>0&&fmt(num(entry.run))+' kcal'].filter(Boolean)
     parts.push('<div class="runSummary"><b>Futás</b>'+stats.map(v=>'<span>'+v+'</span>').join('')+'</div>')
     const extra=[pace&&pace+'/km',pulse&&pulse+' bpm',num(entry.exercise)!=null&&num(entry.exercise)!==num(entry.run)&&'Összes edzés '+fmt(num(entry.exercise))+' kcal'].filter(Boolean)
     if(extra.length)parts.push('<div class="runStats">'+extra.map(v=>'<span>'+v+'</span>').join('')+'</div>')
   }else if(num(entry.exercise)!=null){
     parts.push('<div>Aktív égetés <b>'+fmt(num(entry.exercise))+' kcal</b></div>')
   }
   if(row.manual!=null)parts.push('<div class="runIncluded">A teljes égetés már tartalmazza '+(running?'a futást.':'az aktív égetést.')+'</div>')
   return '<div class="dailyMovement" aria-live="polite">'+parts.join('')+'</div>'
 }

 return {schedule,model,balanceLabel,period,editor,weight,dailyMovement,warning,get dirty(){return dirty}}
})()
