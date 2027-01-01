const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let localStorage={},requests=[],allow=false
function boot(){
 const els={},el=()=>({querySelectorAll:()=>[],before(){},insertAdjacentHTML(){},append(){},replaceChildren(){},value:''})
 const ctx=vm.createContext({localStorage,AbortSignal,confirm:()=>allow,setTimeout:f=>f(),document:{getElementById:k=>els[k]??=el(),createElement:el,querySelector:()=>null,querySelectorAll:()=>[]}})
 const run=x=>vm.runInContext(x,ctx)
 els.pass={value:"test"}
 for(const f of ['engine','app'])run(fs.readFileSync('public/'+f+'.js','utf8'))
 ctx.fetch=async(_,args)=>{
  let c=JSON.parse(args.body).code;requests.push(c)
  let rows=run('dataFor("'+c+'",["rev"]).rev').map((r,i)=>({thscode:c,fiscal_year:2023+i,fiscal_period:'FY',currency:'CNY',operating_income:r}))
  return {ok:true,json:async()=>({rows})}
 }
 return run
}
;(async()=>{
 let run=boot()
 await run("$('finance').checked=true;$('q').value='比亚迪和宁德时代2025年营收';$('make').onclick()")
 await run('execute(true)')
 run=boot()
 await run('execute(false)')
 assert.equal(run('s.i'),1);assert.equal(requests.length,1)
 allow=true;await run('execute(false)')
 assert.deepEqual(requests,['002594.SZ','300750.SZ'])
 assert.equal(run('s.i'),4)
 await run("$('q').value='明天买入比亚迪？';$('make').onclick()")
 assert.equal(run("$('output').innerHTML"),'');assert.equal(run('db.length'),1)
 assert.equal(requests.length,2)
 console.log('PASS resume and refusal')
 async function task(q){
  await run("$('finance').checked=false;$('q').value="+JSON.stringify(q)+";$('make').onclick()")
  await run('execute(false)')
 }
 await task('比较比亚迪和宁德时代 2025 年的盈利质量')
 assert.equal(run('s.i'),7)
 assert.match(run("$('output').innerHTML"),/55.69/)
 assert.match(run("$('output').innerHTML"),/43.37/)
 assert.equal(run('s.calls'),0)
 await task('上轮标的 2024 归母净利润')
 assert.equal(run('s.codes.length'),2)
 assert.ok(run('s.prior.length')>0)
 await task('比亚迪 2025 年增长是否同步？')
 assert.match(run('s.reason'),/追加/)
 assert.equal(run('s.i'),4)
 await task('宁德时代营收两年复合增长')
 assert.match(run('s.extras.trend[0]'),/两年复合/)
 assert.match(run('s.lines[0]'),/两年复合增速 .2[.]80%/)
 const view=run("$('output').innerHTML")
 assert.ok(view.includes('+2.80%')&&view.indexOf('+2.80%')<view.indexOf('+17.04%'))
 await run("fetch=async()=>({ok:true,json:async()=>({codes:['002594.SZ'],year:2025,metrics:['rev','profit'],modules:['cash'],tokens:120})});$('model').checked=true")
 await task('比亚迪 2025 年营收和利润')
 assert.equal(run('s.calls'),1)
 assert.equal(run('s.modules.includes("cash")'),true)
 assert.match(run('s.planner'),/已校验/)
 console.log('PASS v3 workflow')
})()
