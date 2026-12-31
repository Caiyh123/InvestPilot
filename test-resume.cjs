const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let localStorage={},requests=[],allow=false
function boot(){
 const els={},el=()=>({querySelectorAll:()=>[],append(){},replaceChildren(){},value:''})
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
})()
