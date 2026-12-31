import io,json,os,unittest
from unittest.mock import patch
from api import research as r
class Gateway(unittest.TestCase):
    def test_cloud(self):
        def post(body,fixture=None,code='abcdef0123456789'):
            raw=json.dumps(body).encode()
            env=dict(REQUEST_METHOD='POST',CONTENT_TYPE='application/json',CONTENT_LENGTH=str(len(raw)),HTTP_X_REVIEW=code,**{'wsgi.input':io.BytesIO(raw)})
            status=[]
            with patch.object(r,'send',side_effect=[fixture]):
                result=r.app(env,lambda s,h:status.append(s))
            return status[0],json.loads(result[0])
        args={'action':'finance','code':'002594.SZ'}
        with patch.dict(os.environ,dict(FUYAO_API_KEY='x',DEEPSEEK_API_KEY='x',REVIEW_CODE='')):
            self.assertEqual(post(args)[0],'403 Forbidden')
            os.environ['REVIEW_CODE']='abcdef0123456789'
            self.assertEqual(post(args,code='bad')[0],'403 Forbidden')
            for result in [TimeoutError(),{'code':2003},{'code':0,'data':{'data_status':'not_ready'}}]:
                self.assertIn('error',post(args,result)[1])
            row={'fiscal_year':2025,'foo':'hidden','currency':'CNY'}
            self.assertNotIn('foo',post(args,{'code':0,'data':{'item':[row]}})[1]['rows'][0])
            p=dict(codes=['002594.SZ'],metrics=['rev'],year=2025)
            x=post({'action':'plan','q':'test'},dict(choices=[dict(message=dict(content=json.dumps(p)))],usage=dict(total_tokens=55)))
            self.assertEqual(x[1]['tokens'],55)
            self.assertIn('error',post(dict(action='finance',code='bad'))[1])
if __name__=='__main__':unittest.main()
