import os,getpass,webbrowser,threading
from pathlib import Path
from wsgiref.simple_server import make_server
from api.research import app
def local(env,start):
    path=env['PATH_INFO']
    if path=='/api/research':
        env['investpilot.local']=True
        return app(env,start)
    if path=='/':path='/index.html'
    if path not in ('/app.js','/engine.js','/index.html','/ui.css'):
        start('404 Not Found',[]);return [b'']
    mime={'.js':'text/javascript','.css':'text/css','.html':'text/html'}[Path(path).suffix]
    start('200 OK',[('Content-Type',mime+'; charset=utf-8'),('Content-Security-Policy',"frame-ancestors 'none'")])
    return [(Path(__file__).parent/'public'/path[1:]).read_bytes()]
if __name__=='__main__':
    for k in ['FUYAO_API_KEY','DEEPSEEK_API_KEY']:
        if not os.getenv(k):os.environ[k]=getpass.getpass(k+' (Enter to skip): ').strip()
    with make_server('127.0.0.1',8766,local) as http:
        print('http://127.0.0.1:8766')
        threading.Timer(.7,lambda:webbrowser.open('http://127.0.0.1:8766')).start()
        http.serve_forever()
