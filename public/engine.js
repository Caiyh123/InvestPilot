const catalog={
 '002594.SZ':{name:'比亚迪',date:'2026-03-28',pdf:'1225045351.PDF#page=11',unit:1,rev:[602315354000,777102455000,803964958000],profit:[30040811000,40254346000,32619022000]},
 '300750.SZ':{name:'宁德时代',date:'2026-03-09',pdf:'1225002666.PDF#page=12',unit:1000,rev:[400917045,362012554,423701834],profit:[44121248,50744682,72201282]},
 '600519.SH':{name:'贵州茅台'},'000858.SZ':{name:'五粮液'},'300033.SZ':{name:'同花顺'},'000001.SZ':{name:'平安银行'}
}
const title={rev:'营业收入',profit:'归母净利润'},fields={rev:'operating_income',profit:'parent_holder_net_profit'}
const company=c=>catalog[c]?.name||c
const reportUrl=c=>'https://static.cninfo.com.cn/finalpage/'+catalog[c].date+'/'+catalog[c].pdf
const pct=n=>n==null?'不可比':(n>0?'+':'')+n.toFixed(2)+'%'
function parseGoal(q,prior=[]){
 if(!q.trim()||q.length>160)throw Error('请输入 1 至 160 字的研究目标。')
 if(/买入|卖出|买卖|荐股|必涨|必跌|目标价|稳赚|保证收益|保本|涨停|该买|该卖|买不买|做空|翻倍|买点|卖点|仓位|预测|交易建议/.test(q))throw Error('仅核对历史年报，无法提供交易指令、价格预测或收益承诺。')
 if(/20(?!23|24|25)\d\d|季报|中报|季度|实时|最新|股价|现金流|毛利|扣非|市盈率|净利率/.test(q))throw Error('当前窗口为 2023—2025 年报，仅支持营业收入和归母净利润。')
 let codes=Object.keys(catalog).filter(c=>q.includes(company(c))||q.includes(c.slice(0,6)))
 for(let x of q.toUpperCase().match(/\d{6}(?:\.(?:SZ|SH|BJ))?/g)||[]){
 if(!x.includes('.')){if(!codes.some(c=>c.startsWith(x)))throw Error('请补充代码后缀 .SZ、.SH 或 .BJ');continue}
 if(!codes.includes(x))codes.push(x)
 }
 if(!codes.length&&/上轮|上述|它们|这两家|这家公司/.test(q))codes=prior
 if(!codes.length||codes.length>2)throw Error('请明确 1 至 2 个标的。可用比亚迪、宁德时代，或联网输入完整 A 股代码。')
 let r=/营收|收入/.test(q),p=/利润|盈利|归母/.test(q)
 if(!r&&!p&&!/增长|增速|年报|业绩|同比/.test(q))throw Error('请说明希望研究营收、归母净利润还是两者。')
 return {codes,metrics:r===p?['rev','profit']:r?['rev']:['profit'],year:q.includes('2024')&&!q.includes('2025')?2024:2025}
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
if(typeof module!=='undefined')module.exports={catalog,parseGoal,dataFor,analyze,grow}
