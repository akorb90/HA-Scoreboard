"""In-memory adapter for the SQL subset used by the app. No network access."""
import io
import json
from pathlib import Path
import sqlite3
import sys
import unittest

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent / "scoreboard"))
import server


class Connection:
    def __init__(self,db):
        self.db=db

    def cursor(self):
        return self

    def execute(self,sql,params=()):
        sql=sql.replace("%s","?").replace("INSERT IGNORE","INSERT OR IGNORE")
        if sql.startswith("CREATE TABLE"):
            sql=sql.split(",modified")[0]+")"
        self.result=self.db.execute(sql,params)
        self.rowcount=self.result.rowcount

    def fetchone(self):
        return self.result.fetchone()

    def commit(self):
        self.db.commit()

    def rollback(self):
        self.db.rollback()

    def close(self):
        pass


class Tests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.factory=lambda: Connection(self.db)
        self.app=server.make_app(server.Board(self.factory,True))
        self.live=json.loads((ROOT/"live.json").read_text())
        self.past=json.loads((ROOT/"past.json").read_text())

    def request(self,req=None,path="/api/state",status=200,**opts):
        body=server.encode(req)
        env={"REMOTE_ADDR":server.INGRESS,"REQUEST_METHOD":"POST",
             "CONTENT_TYPE":"application/json","HTTP_X_SCOREBOARD":"1",
             "CONTENT_LENGTH":str(len(body)),"wsgi.input":io.BytesIO(body),
             "PATH_INFO":path,**opts}
        result=[]
        raw=b"".join(self.app(env,lambda code,headers:result.append(int(code.split()[0]))))
        self.assertEqual(result,[status])
        return json.loads(raw) if raw.startswith(b"{") else raw

    def test_reload_and_conflict(self):
        self.live["names"][0]="Jörg 🎱"
        self.assertEqual(self.request({"revision":-1}),{"revision":0,"data":None})
        self.assertEqual(self.request({"revision":0,"data":self.live}),{"revision":1})
        self.app=server.make_app(server.Board(self.factory))
        self.assertEqual(self.request({"revision":1}),{"revision":1})
        self.assertEqual(self.request({"revision":0,"data":self.past}),{"conflict":True})
        self.assertEqual(self.request({"revision":-1})["data"],self.live)
        self.request({"revision":1,"data":self.past})
        self.app=server.make_app(server.Board(self.factory,True))
        self.assertEqual(self.request({"revision":-1})["data"],self.past)

    def test_duel(self):
        state=dict(self.live,count=2,duel=[{"breaker":1,"side":2}],duelNext=0)
        self.request({"revision":-1})
        self.request({"revision":0,"data":state})
        self.app=server.make_app(server.Board(self.factory))
        self.assertEqual(self.request({"revision":-1})["data"],state)
        for override in ({"duelNext":2},{"duel":None},{"duel":[{"breaker":0,"side":3}]}):
            self.request({"revision":1,"data":dict(state,**override)},status=422)

    def test_disciplines(self):
        self.request({"revision":-1})
        self.past["types"]={"duel":"14/1","free":"8","4101":"10"}
        self.past["history"][0]["type"]="9"
        self.request({"revision":0,"data":self.past})
        self.assertEqual(self.request({"revision":-1})["data"],self.past)
        self.request({"revision":1,"data":dict(self.past,types={"duel":"5"})},status=422)
        self.past["history"][0]["type"]="invalid"
        self.request({"revision":1,"data":self.past},status=422)

    def test_opening(self):
        state=dict(self.live,count=2,opening={"lag":0,"first":1},breakSeed=1)
        self.request({"revision":-1})
        self.request({"revision":0,"data":state})
        self.assertEqual(self.request({"revision":-1})["data"],state)
        for bad in (None,{"lag":1},{"lag":True,"first":1},{"lag":0,"first":2}):
            self.request({"revision":1,"data":dict(state,opening=bad)},status=422)
        self.past["history"][0]["opening"]=state["opening"]
        self.request({"revision":1,"data":self.past},status=422)

    def test_sequence(self):
        state=dict(self.past,sequence=[["4101",2],[2,1],["duel",1]])
        record=state["history"][0]
        record["sequence"]=[2,1,3]
        self.request({"revision":-1})
        self.request({"revision":0,"data":state})
        self.app=server.make_app(server.Board(self.factory))
        self.assertEqual(self.request({"revision":-1})["data"],state)
        for bad in ([2,2],[4],[[4,1]],[[0,0]],[[1,True]],["bad"]):
            record["sequence"]=bad
            self.request({"revision":1,"data":state},status=422)
        for bad in ([["duel",0]],[["4101",1],["4101",1]],[[6,1]],None):
            self.request({"revision":1,"data":dict(self.live,sequence=bad)},status=422)

    def test_ingress(self):
        self.request({},status=403,REMOTE_ADDR="127.0.0.1",HTTP_X_FORWARDED_FOR=server.INGRESS)
        self.request({},status=403,HTTP_X_SCOREBOARD="")
        self.request({},status=415,CONTENT_TYPE="text/plain")
        self.request({},status=405,REQUEST_METHOD="GET")
        for path in ("/.env","/server.py","/../data/options.json"):
            self.request(path=path,status=404,REQUEST_METHOD="GET")
        for path in server.STATIC:
            self.assertTrue(self.request(path=path,REQUEST_METHOD="GET"))

    def test_validation(self):
        self.request({"revision":True},status=400)
        self.request({"revision":0,"data":None},status=422)
        self.request({"revision":0,"data":dict(self.live,count=7)},status=422)
        self.request({"revision":0},status=413,CONTENT_LENGTH="5000000")
        self.request({"revision":-1})
        self.db.execute("UPDATE scoreboard_state SET payload='broken'")
        self.assertEqual(self.request({"revision":-1},status=503)["error"],"incompatible")

    def test_missing(self):
        self.request({"revision":-1})
        self.db.execute("DELETE FROM scoreboard_state")
        self.assertEqual(self.request({"revision":-1},status=503)["error"],"missing_board")
        self.app=server.make_app(None)
        self.assertEqual(self.request({"revision":-1},status=503)["error"],"configuration")


if __name__=="__main__":
    unittest.main()
