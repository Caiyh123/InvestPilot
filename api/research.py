"""WSGI financial tool gateway. Deny paid services by default."""
import hmac,json,os,re,time,threading,urllib.request,urllib.error
from collections import deque
calls=deque()
lock=threading.Lock()

def send(url,key,body=None):
    headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'} if body else {'X-api-key':key}
    req=urllib.request.Request(url,json.dumps(body).encode() if body else None,headers)
    with urllib.request.urlopen(req,timeout=15) as f:
        return json.load(f)

def query(args):
    if args.get('action')=='finance':
        key=os.environ.get('FUYAO_API_KEY')
        code=args.get('code','')
        if not key or not re.fullmatch(r'[0-9]{6}\.(SZ|SH|BJ)',code):return {'error':'扶摇未配置或代码错误'}
        x=send('https://fuyao.aicubes.cn/api/a-share/financials/income-statements?thscode='+code+'&period=annual&limit=5',key)
        if x['code']!=0:return {'error':'扶摇业务错误 '+str(int(x['code']))}
        if x['data'].get('data_status') not in (None,'ready'):return {'error':'数据未就绪'}
        keys='thscode fiscal_year fiscal_period currency operating_income parent_holder_net_profit'.split()
        return {'rows':[{k:r.get(k) for k in keys} for r in x['data']['item'] if r.get('fiscal_year') in (2023,2024,2025)]}
    if args.get('action')=='plan':
        key=os.environ.get('DEEPSEEK_API_KEY')
        if not key:return {'error':'模型未配置'}
        system='规划年报工具，仅返回 JSON。格式 {"codes":["002594.SZ","300750.SZ"],"metrics":["rev","profit"],"year":2025,"modules":["margin"]}。比亚迪002594.SZ，宁德时代300750.SZ，贵州茅台600519.SH，五粮液000858.SZ，同花顺300033.SZ，平安银行000001.SZ。仅列目标提到的公司。rev营业收入，profit归母净利润，增长是否同步取两者。只问一项只列一项。若有多个年份取2025。提到上轮时参考上轮摘要。质量分析取营收和归母。现金流或扣非同时取归母作对照。modules 按目标选择有必要的分析工具，可为空，margin 归母净利率需两指标，trend 两年复合增长仅2025年，core 扣非核对与 cash 经营现金流核对仅支持比亚迪和宁德时代且需要归母。明确要求的模块必须包含。不得输出建议、数字结论或其他文字。'
        inp=json.dumps({'目标':str(args['q'])[:160],'上轮':str(args.get('prior',''))[:220]},ensure_ascii=False)
        x=send('https://api.deepseek.com/chat/completions',key,dict(model='deepseek-v4-flash',thinking={'type':'disabled'},max_tokens=150,response_format={'type':'json_object'},messages=[dict(role='system',content=system),dict(role='user',content=inp)]))
        p=json.loads(x['choices'][0]['message']['content'])
        return dict(modules=p.get('modules',[]),metrics=p['metrics'],codes=p['codes'],year=p['year'],tokens=int(x['usage']['total_tokens']))
    return {'error':'未知工具'}

def app(env,start_response):
    def done(obj,status='200 OK'):
        data=json.dumps(obj).encode()
        start_response(status,[('Content-Type','application/json'),('Cache-Control','no-store'),('Content-Length',str(len(data)))])
        return [data]
    local=env.get('investpilot.local') is True
    token=os.getenv('REVIEW_CODE','')
    valid=local or (len(token)>=16 and token.isascii())
    if env['REQUEST_METHOD']=='GET':
        return done(dict(lock=not local,finance=valid and bool(os.getenv('FUYAO_API_KEY')),model=valid and bool(os.getenv('DEEPSEEK_API_KEY'))))
    if env['REQUEST_METHOD']!='POST' or not valid:return done({},'403 Forbidden')
    if local:
        if env.get('HTTP_ORIGIN')!='http://127.0.0.1:8767' or env.get('HTTP_HOST')!='127.0.0.1:8767':return done({},'403 Forbidden')
    elif not hmac.compare_digest(token.encode(),env.get('HTTP_X_REVIEW','').encode()):return done({},'403 Forbidden')
    try:
        n=int(env.get('CONTENT_LENGTH') or 0)
        if not 0<n<=4096 or env.get('CONTENT_TYPE')!='application/json':return done({},'400 Bad Request')
        args=json.loads(env['wsgi.input'].read(n))
        with lock:
            now=time.monotonic()
            while calls and calls[0]<now-60:calls.popleft()
            if len(calls)>=20:return done({},'429 Too Many Requests')
            calls.append(now)
        return done(query(args))
    except urllib.error.HTTPError as e:return done(dict(error='上游 HTTP '+str(e.code)))
    except Exception:return done(dict(error='超时、断网或响应格式异常'))
