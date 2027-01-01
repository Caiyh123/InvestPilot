const catalog={
 '002594.SZ':{name:'比亚迪',date:'2026-03-28',pdf:'1225045351.PDF#page=11',unit:1,core:[28462432000,36982887000,29445703000],cash:[169725025000,133453873000,59135544000],rev:[602315354000,777102455000,803964958000],profit:[30040811000,40254346000,32619022000]},
 '300750.SZ':{name:'宁德时代',date:'2026-03-09',pdf:'1225002666.PDF#page=12',unit:1000,core:[40091674,44992919,64507864],cash:[92826124,96990345,133219982],rev:[400917045,362012554,423701834],profit:[44121248,50744682,72201282]},
 '600519.SH':{name:'贵州茅台'},'000858.SZ':{name:'五粮液'},'300033.SZ':{name:'同花顺'},'000001.SZ':{name:'平安银行'}
}
const title={core:'扣非归母净利润',cash:'经营现金流净额',rev:'营业收入',profit:'归母净利润'},fields={core:'年报 · 扣除非经常性损益后的归母净利润',cash:'年报 · 经营活动产生的现金流量净额',rev:'operating_income',profit:'parent_holder_net_profit'}
const company=c=>catalog[c]?.name||c
const reportUrl=c=>'https://static.cninfo.com.cn/finalpage/'+catalog[c].date+'/'+catalog[c].pdf
const pct=n=>n==null?'不可比':(n>0?'+':'')+n.toFixed(2)+'%'
function parseGoal(q,prior=[]){
 if(!q.trim()||q.length>160)throw Error('请输入 1 至 160 字的研究目标。')
 if(/买入|卖出|买卖|荐股|必涨|必跌|目标价|稳赚|保证收益|保本|涨停|该买|该卖|买不买|做空|翻倍|买点|卖点|仓位|预测|交易建议/.test(q))throw Error('仅核对历史年报，无法提供交易指令、价格预测或收益承诺。')
 if(/推荐股票|值得买|收益保证|稳赚|明天|下周|涨跌|抄底|清仓|加仓|减仓|投资建议/.test(q))throw Error('仅核对历史年报，无法提供交易建议。')
 const clean=q.replace(/\d{6}(?:\.[a-z]+)?/ig,'')
 if(/19\d\d|20(?!23|24|25)\d\d|季度|季报|中报|半年|实时|最新|股价|毛利|市盈率|资产负债|自由现金流|投资现金流|筹资现金流|ROE/i.test(clean))throw Error('仅支持 2024 或 2025 年度同比、归母净利率与两年复合增长。')
 const located=[]
 for(let [c,b] of Object.entries(catalog)){
  const pos=q.indexOf(b.name)
  if(pos>=0)located.push([pos,c])
 }
 for(const match of q.toUpperCase().matchAll(/\d{6}(?:\.[A-Z]+)?/g)){
  const token=match[0],known=Object.keys(catalog).find(c=>c.startsWith(token.slice(0,6)))
  if(token.includes('.')&&(!/^\d{6}\.(SZ|SH|BJ)$/.test(token)||known&&known!==token))throw Error('请核对证券代码与交易所后缀。')
  if(!known&&!token.includes('.'))throw Error('请补充 .SH、.SZ 或 .BJ 后缀。')
  located.push([match.index,known||token])
 }
 let codes=[...new Set(located.sort((a,b)=>a[0]-b[0]).map(x=>x[1]))]
 if(!codes.length&&/上轮|上述|它们|这两家|这家公司|上次/.test(q))codes=prior
 if(!codes.length)throw Error('请选择研究对象，或输入完整证券代码。')
 if(codes.length>2)throw Error('每次最多比较两家公司。')
 if(codes.length===1&&/对比|比较/.test(q)&&/和|与|、|vs/i.test(q)&&!/(营收|收入|利润|现金流|年度|增速|归母|20\d\d)/.test(q.split(/和|与|、|vs/i).pop().slice(0,2)))throw Error('请核对第二家公司，建议使用两个完整证券代码。')
 const quality=/质量|含金量/.test(q),margin=/利率|利润率|盈利能力/.test(q)||quality
 const trend=/复合|CAGR|两年年化/i.test(q)
 if(!/202[45]/.test(clean)&&!trend)throw Error('请选择目标年度。2023 年仅作基期。')
 if(trend&&clean.includes('2024')&&!clean.includes('2025'))throw Error('两年复合增长固定覆盖 2023 至 2025 年。')
 const year=trend||clean.includes('2025')?2025:2024
 const rev=/营收|收入/.test(q),profit=/利润|盈利|归母/.test(q),cash=/现金流/.test(q),core=/扣非/.test(q)
 const both=margin||(!rev&&!profit&&!cash&&!core&&/增长|增速|年报|业绩|同比|复合/.test(q))
 const metrics=[...(both||rev?['rev']:[]),...(both||profit||core||cash?['profit']:[])]
 if(!metrics.length)throw Error('请选择要研究的指标。')
 const full=codes.every(c=>catalog[c]?.pdf)
 if((cash||core)&&!full)throw Error('现金流与扣非目前仅覆盖比亚迪和宁德时代。请缩小标的范围。')
 const modules=[...(margin?['margin']:[]),...(trend?['trend']:[]),...(full&&(core||quality)?['core']:[]),...(full&&(cash||quality)?['cash']:[])]
 return {codes,metrics,year,modules,limited:quality&&!full}
}
function validateModules(x,p){
 if(!Array.isArray(x)||new Set(x).size!==x.length||x.some(k=>!['margin','trend','core','cash'].includes(k)))throw Error('模型选择了未注册的工具')
 if((x.includes('margin')&&p.metrics.length!==2)||(x.includes('trend')&&p.year!==2025)||x.some(k=>['core','cash'].includes(k)&&(!p.metrics.includes('profit')||!p.codes.every(c=>catalog[c]?.pdf))))throw Error('模型选择了不可用的证据或口径')
 return [...new Set([...p.modules,...x])]
}
function ratio(a,b){return b>0?100*a/b:null}
function compound(a,b){return a>0&&b>=0?100*(Math.sqrt(b/a)-1):null}
function supplements(k,v,i,metrics){
 if(k==='margin'){
  const prev=ratio(v.profit[i-1],v.rev[i-1]),now=ratio(v.profit[i],v.rev[i])
  return prev==null||now==null?'收入非正，归母净利率不可比。':'归母净利率从 '+prev.toFixed(2)+'% 变为 '+now.toFixed(2)+'%，'+(now>prev?'上升 ':now<prev?'下降 ':'持平 ')+Math.abs(now-prev).toFixed(2)+' 个百分点。'
 }
 if(k==='trend')return metrics.map(m=>title[m]+'两年复合增速 '+pct(compound(v[m][0],v[m][2]))).join('，')+'。'
 const a=grow(v[k][i-1],v[k][i]),b=grow(v.profit[i-1],v.profit[i])
 return title[k]+'同比 '+pct(a)+(a==null||b==null?'，与归母增速不可比。':'，较归母增速'+(a>b?'高 ':a<b?'低 ':'相同，差 ')+Math.abs(a-b).toFixed(2)+' 个百分点。')
}
function dataFor(c,ms,rows){
 const b=catalog[c],out={}
 for(let m of ms)out[m]=[2023,2024,2025].map((y,i)=>{
 const orig=b?.pdf?b[m][i]*b.unit:null
 if(rows===undefined){if(orig===null)throw Error('没有公开快照');return orig}
 if(!Array.isArray(rows))throw Error('响应缺失')
 let hits=rows.filter(r=>r.thscode===c&&r.fiscal_year===y&&r.fiscal_period==='FY'&&r.currency==='CNY')
 if(hits.length!==1||!Number.isFinite(hits[0][fields[m]]))throw Error(y+' '+title[m]+' 缺数、重复或口径异常')
 const value=hits[0][fields[m]]
 if(orig!==null&&orig!==value)throw Error(y+' '+title[m]+' 冲突，年报 '+orig+' 元，扶摇 '+value+' 元，请人工复核')
 return value
 })
 return out
}
function grow(a,b){return a>0&&Number.isFinite(b)?100*(b/a-1):null}
function analyze(s){
 let result=[],index=s.year-2023
 for(const c of s.codes){
 let v=s.data[c],rates={}
 for(let m of s.metrics)rates[m]=grow(v[m][index-1],v[m][index])
 let text='基期非正，不能按常规增速比较。'
 if(Object.values(rates).every(Number.isFinite)){
 if(s.metrics.length===2)text='营收与归母净利润'+(Math.sign(rates.rev)===Math.sign(rates.profit)?'变动方向一致':'变动方向不同')+'，归母增速减营收增速为 '+(rates.profit-rates.rev).toFixed(2)+' 个百分点。'
 else text=title[s.metrics[0]]+'同比'+(rates[s.metrics[0]]>0?'增加':rates[s.metrics[0]]<0?'减少':'持平')+'。'
 }
 result.push({c,rates,text})
 }
 let comparison=[]
 if(result.length===2)for(let m of s.metrics){
 let [a,b]=result.map(x=>x.rates[m])
 comparison.push(title[m]+'增速差（前者减后者）'+([a,b].every(Number.isFinite)?(a-b).toFixed(2)+' 个百分点':'不可比'))
 }
 return {result,comparison}
}
if(typeof module!=='undefined')module.exports={validateModules,compound,supplements,catalog,parseGoal,dataFor,analyze,grow}
