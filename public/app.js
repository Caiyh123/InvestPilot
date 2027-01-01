const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const intro=$('q').value
let db=[],s,busy=false,pause=false
try{db=JSON.parse(localStorage.pilotV3||'[]')}catch{}
function save(){
 try{localStorage.pilotV3=JSON.stringify(db)}catch{$('msg').textContent='无法保存进度，请导出报告。'}
 draw()
}
function load(t){$('clarify').innerHTML='';s=t;$('q').value=t?.q||intro;$('msg').textContent='';draw()}
const remote=document.querySelector('meta[name=service]')
if(remote&&location.protocol!=='file:')fetch('/api/research').then(r=>r.json()).then(x=>{
 if(!x.model&&!x.finance)return
 $('mode').textContent='增强服务 · 按需授权'
 $('auth').innerHTML=(x.lock?'<input type="password" id="pass" placeholder="演示访问码" autocomplete="off">':'')+(x.model?'<label><input id="model" type="checkbox">授权 DeepSeek 规划一次（发送目标及摘要）</label>':'')+(x.finance?'<label><input id="finance" type="checkbox">批准后查询扶摇年报</label>':'')+'<br><small>以上选项用于新计划。恢复已有计划时，剩余联网取数将另行确认。外部请求可能计费。请勿输入 API 密钥或隐私信息。</small>'
}).catch(()=>$('mode').textContent='服务不可达 · 公开年报模式')
async function api(body){
 if(s.calls>=5)throw Error('已达五次请求上限')
 s.calls++;save()
 let r=await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json','X-Review':$('pass')?.value||''},body:JSON.stringify(body),signal:AbortSignal.timeout(21000)})
 if(!r.ok)throw Error(r.status===403?'访问码无效或服务未启用':'HTTP '+r.status)
 let x=await r.json()
 if(x.error)throw Error(x.error)
 return x
}
const moduleNames={margin:'归母净利率',trend:'两年复合增长',core:'扣非归母核对',cash:'经营现金流核对'}
const why={margin:'归母净利润 ÷ 营业收入，观察每元收入对应的归母利润变化。',trend:'以 2023 为基期，对照单年变化与 2023—2025 年化增速。',core:'读取公开年报的扣非归母字段，比较剔除非经常性损益前后的增速。',cash:'读取合并经营现金流净额。与归母利润的归属口径不同，仅比较变化。'}
const available=k=>k==='trend'?s.year===2025:k==='margin'?s.metrics.length===2:s.metrics.includes('profit')&&s.codes.every(c=>catalog[c]?.pdf)
const allFields=()=>s.metrics.concat(s.modules.filter(k=>['cash','core'].includes(k)))
const tools={
 read:{label:'年报取数',async run(c){
 let rows
 if(s.live){const x=await api({action:'finance',code:c});if(!Array.isArray(x.rows))throw Error('未返回数据');rows=x.rows}
 s.data[c]=dataFor(c,s.metrics,rows);s.times[c]=new Date().toISOString()
 }},
 calc:{label:'计算同比与差异',run(){s.calc=analyze(s)
 if(!s.skipMargin&&s.metrics.length===2&&!s.modules.includes('margin')&&s.calc.result.some(({rates:r})=>[r.profit,r.rev].every(Number.isFinite)&&Math.sign(r.rev)!==Math.sign(r.profit))){
 s.modules.push('margin');s.tasks.splice(s.i+1,0,['margin'])
 s.reason='发现营收与利润方向不同，追加本地净利率计算，不增加请求。';s.log.push(s.reason)
 }}},
 write:{label:'生成带出处的简报',run(){
 s.lines=s.calc.result.map(({c,rates,text},i)=>company(c)+' [E'+(i+1)+'] '+s.year+' 年 '+s.metrics.map(m=>title[m]+'同比 '+pct(rates[m])).join('，')+'。'+text).concat(s.calc.comparison)
 for(const k of s.modules)s.lines.push(...s.extras[k].map((t,i)=>company(s.codes[i])+' [E'+(i+1)+'] '+t))
 if(s.modules.includes('trend'))s.lines.sort((a,b)=>Number(b.includes('两年复合增速'))-Number(a.includes('两年复合增速')))
 s.lines.push('解释边界：同比差不能证明变动原因。经营现金流为合并口径，归母利润仅归属于母公司股东。')
 }}
}
for(const [k,label] of Object.entries(moduleNames)){
 tools[k]={label,run(){
  s.extras[k]=s.codes.map(c=>{
   if(k==='cash'||k==='core')Object.assign(s.data[c],dataFor(c,[k]))
   return supplements(k,s.data[c],s.year-2023,s.metrics)
  })
 }}
}
function setup(){
 s.extras={};s.calc=null;s.reason=''
 s.modules=s.modules.filter(available)

 s.tasks=s.codes.map(c=>['read',c]).concat([['calc'],...s.modules.map(k=>[k]),['write']])
 s.i=0;s.data={};s.times={};s.error='';s.lines=null;s.approved=false
}
$('fresh').onclick=()=>load(null)
$('remove').onclick=()=>{if(s&&confirm('仅删除本条研究，其他记录中引用的摘要仍会保留。')){db=db.filter(t=>t!==s);load(db[0]);save()}}
$('samples').onclick=e=>{if(e.target.tagName==='BUTTON')$('q').value=e.target.textContent==='对比两家'?intro:e.target.textContent}
$('make').onclick=async()=>{
 if(busy)return
 $('clarify').innerHTML=''
 let parent=s
 let q=$('q').value.trim(),p,live=!!$('finance')?.checked,model=!!$('model')?.checked
 try{
 p=parseGoal(q,s?.codes)
 if(!live&&p.codes.some(c=>!catalog[c]?.pdf))throw Error('公开模式支持比亚迪与宁德时代。其他完整 A 股代码需授权扶摇。')
 if((live||model)&&$('pass')&&!$('pass').value)throw Error('请输入演示访问码，或取消授权使用公开版。')
 }catch(e){
 if(s){load(null);$('q').value=q}
 const opts=e.message.includes('请选择目标')?['2025 年','2024 年']:e.message.includes('请选择研究')?['比亚迪','宁德时代','比亚迪和宁德时代']:e.message.includes('请选择要')?['营收','归母净利润','盈利质量']:[]
 for(const opt of opts){
 const b=document.createElement('button');b.textContent='补充 '+opt
 b.onclick=()=>{load(parent);$('q').value=q+' '+opt;$('msg').textContent='请核对补充后的问题，再生成计划。'}
 $('clarify').append(b)
 }
 $('msg').textContent=e.message+' 本次未生成计划。已有研究可从左侧恢复。';return
 }
 $('msg').textContent=''
 let prior=s?.lines&&/上轮|上述|这家公司|这两家|它们|上次/.test(q)?(s.codes.join(' / ')+' '+s.lines.join(' ')).slice(0,220):''
 s={...p,q,prior,live,log:[],calls:0,tokens:0,planner:'规则规划',warn:'',created:new Date().toLocaleString()}
 db.unshift(s);setup()
 if(model){
 busy=true;s.planner='规划待确认 · 中断后采用规则';save()
 let t=Date.now()
 try{
 let x=await api({action:'plan',q,prior})
 s.tokens=x.tokens||0
 if(!['codes','metrics'].every(k=>Array.isArray(x[k])&&p[k].length===x[k].length&&p[k].every(item=>x[k].includes(item)))||x.year!==p.year)throw Error('模型输出超出确认范围')
 s.modules=validateModules(x.modules||[],p);s.log.push('模型建议 · '+(x.modules||[]).map(k=>moduleNames[k]).join(' / ') + ((x.modules||[]).length?'':'基础同比'));setup();s.planner='DeepSeek · 计划已校验'
 }catch(e){s.planner='规则降级 · '+e.message}
 s.log.push('规划 '+(Date.now()-t)+' ms');busy=false
 }
 save()
}
async function execute(one){
 if(busy||!s||s.lines)return
 if(s.q!==$('q').value.trim()){ $('msg').textContent='研究目标已修改，请先生成新计划，或从左侧重新打开原任务。';return }
 const pending=s.tasks.slice(s.i,one?s.i+1:undefined).filter(([id])=>id==='read')
 if(s.live&&pending.length){
 if($('pass')&&!$('pass').value){$('msg').textContent='请先填写演示访问码再继续。';return}
 if((s.approved||!$('finance')?.checked)&&!confirm('本次将向扶摇请求 '+pending.map(([,c])=>company(c)).join('、')+' 的年度利润表，最多 '+pending.length+' 次。是否授权继续？')){
 $('msg').textContent='已取消联网取数，进度保留。';return
 }
 }
 $('msg').textContent=''
 busy=true;pause=false;s.error='';s.approved=true
 while(!pause&&s.i<s.tasks.length){
 const [id,c]=s.tasks[s.i],t=Date.now();save()
 try{await tools[id].run(c);s.i++}
 catch(e){s.error=(c?company(c)+' · ':'')+e.message}
 s.log.push((c?company(c)+' ':'')+tools[id].label+(s.error?' 停止 ':' ✓ ')+(Date.now()-t)+' ms')
 save();if(one||s.error)break
 await new Promise(resolve=>setTimeout(resolve,430))
 }
 busy=false;save()
}
function source(c,i){
 let b=catalog[c]
 return '[E'+(i+1)+'] '+company(c)+' '+c+' · '+(b?.pdf?'2025 年报 · '+b.date+' · 表内单位'+(b.unit===1?'元':'千元'):'无预置原文')+(s.live?' · 扶摇 FY / CNY（仅所选营收或归母）'+(b?.pdf?' 已核对':' 单一来源'):'')
}
function download(){
 let text=['# '+s.year+' 年报研究','合并口径 · 人民币元 · 2023 / 2024 / 2025',s.planner,s.warn,s.reason,...(s.modules.includes('trend')?['## 2023—2025 年两年复合增长率及单年对照']:[]),...s.lines,...s.modules.map(k=>why[k]),'扣非及经营现金流仅来自公开年报。归母净利率为归母净利润 ÷ 营业收入。复合增速 = (√(2025 金额 ÷ 2023 金额) − 1) × 100%。','同比 = (本期 ÷ 上期 − 1) × 100%，差值按未舍入值计算。历史表现不代表未来。']
 s.codes.forEach((c,i)=>text.push(source(c,i),catalog[c]?.pdf?reportUrl(c):'',s.times[c],...allFields().map(m=>title[m]+' '+fields[m]+' '+s.data[c][m].join(' / '))))
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text.join('\n\n')],{type:'text/markdown'}));a.download='InvestPilot-'+s.year+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function draw(){
 for(let k of ['make','fresh','remove','q'])$(k).disabled=busy
 document.querySelectorAll('#samples button,#auth input').forEach(x=>x.disabled=busy)
 $('history').replaceChildren()
 db.forEach(t=>{let b=document.createElement('button');b.disabled=busy;b.className=t===s?'chosen':'';b.textContent=(t.lines?'✓ ':t.error?'! ':'○ ')+t.codes.map(company).join(' / ')+' · '+(t.modules.includes('trend')?'2023–25 复合':t.year)+' · '+t.metrics.map(m=>m==='rev'?'营收':'利润').join('与');b.onclick=()=>load(t);$('history').append(b)})
 $('output').innerHTML='';$('catalog').innerHTML=''
 $('memory').textContent=s?.prior||'追问时保留最近一份简报摘要，最多 220 字。'
 $('sources').innerHTML='<small>合并年报 · 人民币元<br>归母指归属于上市公司股东的净利润。</small>'
 if(!s){
 $('monitor').innerHTML='<p class="sub">等待计划 · 尚未请求外部服务</p>'
 $('plan').innerHTML='<div class="card"><h2>研究路径</h2><p class="line">01　确认公司、年度和指标<br>02　逐步提取证据并保存进度<br>03　比较增速，导出附来源的报告</p><small>可在任一步暂停。刷新后从最近的检查点继续。</small></div>'
 $('catalog').innerHTML='<div class="pair">'+['002594.SZ','300750.SZ'].map(c=>'<div class="card"><small>'+c+'　·　FY 2025</small><h3>'+company(c)+'</h3><a href="'+reportUrl(c)+'" target="_blank" rel="noopener">查看年度报告 ↗</a></div>').join('')+'</div>';return}
 let status=s.lines?'已完成':s.error?'已停止':busy?'运行中':s.approved?'已保存进度':'待确认'
 $('monitor').innerHTML='<div class="row"><span class="tag">'+status+'</span>'+s.i+' / '+s.tasks.length+' 步</div><progress value="'+s.i+'" max="'+s.tasks.length+'"></progress>'+s.tasks.map(([k,c],i)=>'<div class="step '+(i<s.i?'good':'')+'">'+(i<s.i?'✓ ':i===s.i?'↳ ':'○ ')+tools[k].label+(c?' · '+company(c):'')+'</div>').join('')+'<div class="sub"><hr>'+esc(s.planner)+'<br>外部请求 '+s.calls+'/5　·　已知 '+s.tokens+' tokens<br>未返回用量的请求费用未知<pre>'+esc(s.log.join('\n'))+'</pre></div>'
 $('plan').innerHTML='<div class="card"><div class="row"><h2>'+s.codes.map(company).join(' × ')+'　'+s.year+'</h2><small>'+esc(s.created)+'</small></div><div class="sub">'+esc(s.q)+'</div><p>'+Object.keys(title).map(m=>'<label><input type="checkbox" value="'+m+'" '+(s.metrics.includes(m)?'checked ':'')+(s.approved||busy?'disabled':'')+'>'+title[m]+'</label>').join('')+'</p><small>'+(s.live?'扶摇年度利润表 · 每家公司一次请求，存在年报快照时核对':'公开快照 · 不调用金融接口')+'</small>'+(s.error?'<p class="warn">'+esc(s.error)+'</p>':'')+(s.warn?'<p class="warn">已改用公开年报 · '+esc(s.warn)+'</p>':'')+'<div id="actions"></div></div>'
 $('plan').querySelectorAll('input').forEach(el=>el.onchange=()=>{let m=[...$('plan').querySelectorAll(':checked')].map(x=>x.value);if(!m.length){el.checked=true;return}s.metrics=m;setup();save()})
 const options=document.createElement('div')
 options.className='modules'
 options.innerHTML=(s.limited?'<p class="warn">当前公司缺少公开补充字段，质量分析仅覆盖营收、归母和利润率。</p>':'')+Object.entries(moduleNames).filter(([k])=>available(k)).map(([k,label])=>'<label><input type="checkbox" value="'+k+'" '+(s.modules.includes(k)?'checked ':'')+(busy||s.approved?'disabled':'')+'>'+label+'</label>').join('')+'<div class="sub">'+s.modules.map(k=>why[k]).join('<br>')+'</div>'
 $('actions').before(options)
 options.querySelectorAll('input').forEach(el=>el.onchange=()=>{if(el.value==='margin')s.skipMargin=!el.checked;s.modules=[...options.querySelectorAll(':checked')].map(x=>x.value);setup();save()})
 function button(label,fn,cls=''){let b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;$('actions').append(b)}
 if(!busy&&!s.lines&&s.live) $('actions').insertAdjacentHTML('beforeend','<div class="sub">剩余取数 '+s.tasks.slice(s.i).filter(([k])=>k==='read').length+' 次 · 可在步骤间暂停</div>')
 if(busy)button('本步后暂停',()=>pause=true)
 else if(!s.lines){
 button(s.approved?'继续执行':'批准并执行',()=>execute(false),'start');button('只执行一步',()=>execute(true))
 if((s.error||s.approved)&&s.live&&s.codes.every(c=>catalog[c]?.pdf))button('仅用年报重算',()=>{s.warn=s.error||'用户选择停止联网并重新计算';s.live=false;setup();save()})
 }
 s.codes.forEach((c,i)=>{
 if(!s.data[c])return
 let b=catalog[c]
 $('sources').innerHTML+='<details open><summary>'+source(c,i)+'</summary><small>读入（北京时间） '+new Date(s.times[c]).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})+'</small>'+allFields().filter(m=>s.data[c][m]).map(m=>'<h3>'+title[m]+'</h3><small>'+fields[m]+'</small>'+s.data[c][m].map((v,j)=>'<div class="row"><small>'+(2023+j)+'</small>'+v.toLocaleString('zh-CN')+'</div>').join('')).join('')+(b?.pdf?'<a target="_blank" rel="noopener" href="'+reportUrl(c)+'">主要会计数据和财务指标 ↗</a>':'')+'</details>'
 })
 if(!s.lines)return
 $('output').innerHTML=overview()+'<div class="card"><div class="row"><h2>研究简报</h2><button id="export">导出 Markdown ↓</button></div>'+s.calc.result.map(({c,rates,text},i)=>'<h3>'+company(c)+'　[E'+(i+1)+']</h3><div class="pair">'+s.metrics.map(m=>'<div class="tile"><small>'+s.year+' 年 '+title[m]+'同比</small><br><strong class="'+(rates[m]<0?'down':'good')+'">'+pct(rates[m])+'</strong>'+s.data[c][m].map((v,j)=>'<div class="row"><small>'+(2023+j)+'</small>'+(v/1e8).toFixed(2)+' 亿</div><div class="bars '+(s.year===2023+j?'focus':'')+'" style="width:'+Math.abs(v)*100/Math.max(1,...s.data[c][m].map(Math.abs))+'%"></div>').join('')+'</div>').join('')+'</div><p>'+text+'</p>'+s.modules.map(k=>'<div class="insight"><b>'+moduleNames[k]+' [E'+(i+1)+']</b><br>'+s.extras[k][i]+'</div>').join('')).join('')+'<p class="line">'+s.calc.comparison.join('<br>')+'</p><small>各图按自身绝对值缩放，金额保留正负号。同比为本期除以上期减一，增速差按未舍入值计算。不同业务结构限制可比性，增速无法单独解释原因。</small><p><button id="follow">追问另一年度的归母利润 →</button></p></div>'
 $('export').onclick=download
 $('output').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const d=$('sources').querySelectorAll('details')[+b.dataset.e];d.open=true;d.scrollIntoView({behavior:'smooth',block:'center'})})
 $('plan').innerHTML='<details class="card"><summary>已完成 · '+s.codes.map(company).join(' × ')+'　'+s.year+'　/　查看计划与口径</summary>'+$('plan').innerHTML+'</details>'
 $('follow').onclick=()=>{$('q').value='上轮标的 '+(4049-s.year)+' 年归母净利润同比如何？';$('q').focus()}
}
function overview(){
 const signs=s.calc.result.map(x=>x.rates)
 const names=s.codes.map(company)
 const trend=s.modules.includes('trend')
 const headline=trend?'<h2>2023—2025 年 · 两年复合增长率</h2>'+s.codes.map((c,i)=>'<div class="insight"><b>'+company(c)+' [E'+(i+1)+']</b>'+s.metrics.map(m=>'<div class="row">'+title[m]+'<strong>'+pct(compound(s.data[c][m][0],s.data[c][m][2]))+'</strong></div>').join('')+'</div>').join('')+'<small>按 2025 年金额与 2023 年金额之比开平方后减一。下方单年同比以 2024 年为基期。</small>':''
 const head=s.metrics.length===2?signs.map((r,i)=>names[i]+(![r.rev,r.profit].every(Number.isFinite)?'基期不可比':r.rev>0&&r.profit<0?'增收、利润下降':r.rev>0&&r.profit>0?'收入与利润双增':r.rev<0&&r.profit<0?'收入与利润双降':r.rev<0&&r.profit>0?'收入下降、利润增长':'有指标持平')).join('，'):names.join('与')+'的'+title[s.metrics[0]]+'同比表现'
 const scale=Math.max(1,...signs.flatMap(r=>Object.values(r).map(Math.abs)))
 const rows=s.metrics.map(m=>'<h3>'+title[m]+'同比</h3>'+signs.map((r,i)=>'<div class="compare"><button data-e="'+i+'">'+names[i]+' [E'+(i+1)+']</button><div class="axis"><i style="background:'+(r[m]<0?'#b85321':'#118373')+';left:'+(50+Math.min(0,r[m])/scale*50)+'%;width:'+Math.abs(r[m])/scale*50+'%"></i></div><b>'+pct(r[m])+'</b></div>').join('')).join('')
 return '<div class="card lead"><div class="row"><span class="tag">研究结论　/　FY '+s.year+'</span><small>点击公司查看证据</small></div>'+headline+'<h2>'+(trend?'2025 年同比对照 · ':'')+head+'</h2>'+rows+'<p>'+s.calc.comparison.join('<br>')+'</p>'+(s.reason?'<div class="insight">'+s.reason+'</div>':'')+(s.modules.includes('cash')?'<div class="insight"><b>现金流与利润是否同步？</b>'+s.codes.map((c,i)=>'<div>'+company(c)+' [E'+(i+1)+']　'+s.extras.cash[i]+'</div>').join('')+'<small>经营现金流按合并口径计量。若增速差异明显，可继续查阅存货、应收和应付项目。</small></div>':'')+'<small>中心为零，各行共用增速刻度。同比变化不能解释原因。</small>'+(s.limited?'<p class="warn">缺少扣非及现金流交叉信息。</p>':'')+(s.warn?'<p class="warn">'+esc(s.warn)+' · 已改用年报</p>':'')+'</div>'
}
load(db[0])
