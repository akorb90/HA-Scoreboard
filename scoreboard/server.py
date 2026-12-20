"""Scoreboard – single-board WSGI service, accessible only through HA ingress."""
import json
import logging
import os
from pathlib import Path
import re
from contextlib import closing

HERE = Path(__file__).resolve().parent
LIMIT = 3_500_000
INGRESS = "172.30.32.2"
LOG = logging.getLogger("scoreboard")
STATIC = {
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/scoreboard.js": ("scoreboard.js", "text/javascript"),
    "/scoreboard.css": ("scoreboard.css", "text/css"),
}
STATUS = {200:"OK", 400:"Bad Request", 403:"Forbidden", 404:"Not Found",
          405:"Method Not Allowed", 413:"Content Too Large", 415:"Unsupported Media Type",
          422:"Unprocessable Entity", 503:"Service Unavailable"}


class MissingBoard(Exception):
    pass


class InvalidBoard(Exception):
    pass


def settings(options_path=Path("/data/options.json"), env_path=Path("/config/.env")):
    opts = json.loads(options_path.read_text(encoding="utf-8-sig"))
    if env_path.is_file():
        from dotenv import dotenv_values
        env = dotenv_values(env_path, interpolate=False, encoding="utf-8-sig")
        for field in ("db_user", "db_password", "db_name", "db_host", "db_port"):
            if field.upper() in env:
                opts[field] = env[field.upper()]
    if not all(opts.get(k) for k in ("db_user","db_password","db_name","db_host")):
        raise ValueError("configuration")
    return dict(host=opts["db_host"], port=int(opts.get("db_port",3306)),
                user=opts["db_user"], database=opts["db_name"],
                password=opts["db_password"]), opts.get("initialize_empty") is True


def valid_scores(values, count, limit=9999):
    return (isinstance(values,list) and len(values)==count
            and all(type(v) is int and abs(v)<=limit for v in values))


def valid_names(values, count):
    return isinstance(values,list) and len(values)==count and all(
        isinstance(v,str) and len(v)<=24 for v in values)


def valid_plan(key):
    return isinstance(key,str) and re.fullmatch(r"[3-6][01][0-5][0-5]",key) is not None


DISCIPLINES = ("8","9","10","14/1")


def valid_opening(value):
    return (isinstance(value,dict) and set(value)=={"lag","first"}
            and all(type(v) is int and v in (0,1) for v in value.values()))


def valid_sequence(items, count, entries=None):
    if not isinstance(items,list):
        return False
    seen=set()
    available={e.get("num") for e in entries if type(e.get("num")) is int} if entries is not None else set()
    for item in items:
        if type(item) is int and entries is not None:
            if item not in available or item in seen:
                return False
            seen.add(item)
            continue
        if not isinstance(item,list) or len(item)!=2 or type(item[1]) is not int:
            return False
        key,value=item
        if type(key) is int:
            if not 0<=key<count or not 1<=abs(value)<=9999:
                return False
        elif entries is None and (key=="duel" or valid_plan(key)):
            if value<1 or (key,value) in seen:
                return False
            seen.add((key,value))
        else:
            return False
    return True


def valid_state(data):
    if not isinstance(data,dict):
        return False
    if not (type(data.get("count")) is int and 1 <= data["count"] <= 6
            and valid_names(data.get("names"),6) and valid_scores(data.get("scores"),6)
            and type(data.get("goal")) is int and 0 <= data["goal"] <= 9999
            and isinstance(data.get("history",[]),list)):
        return False
    if not valid_sequence(data.get("sequence",[]),6):
        return False
    types=data.get("types",{})
    if not isinstance(types,dict) or any(
        (key not in ("free","duel") and not valid_plan(key)) or value not in DISCIPLINES
        for key,value in types.items()
    ):
        return False
    if "opening" in data and not valid_opening(data["opening"]):
        return False
    if "breakSeed" in data and ("opening" not in data or type(data["breakSeed"]) is not int
                                or data["breakSeed"] not in (0,1)):
        return False
    if "duelNext" in data and (type(data["duelNext"]) is not int or data["duelNext"] not in (0,1)):
        return False
    if not isinstance(data.get("duel",[]),list):
        return False
    for rack in data.get("duel",[]):
        if not (isinstance(rack,dict) and type(rack.get("breaker")) is int
                and rack["breaker"] in (0,1) and type(rack.get("side")) is int
                and rack["side"] in (1,2)):
            return False
    if "plan" in data and not valid_plan(data["plan"]):
        return False
    for field in ("planByCount","results","breaks","playedBreaks","rotationPaths","live","removedLive"):
        if not isinstance(data.get(field,{}),dict):
            return False
    if not all(valid_plan(v) for v in data.get("planByCount",{}).values()):
        return False
    for field in ("results","breaks","playedBreaks"):
        for code,values in data.get(field,{}).items():
            if not valid_plan(code) or not isinstance(values,dict):
                return False
            for k,v in values.items():
                if not re.fullmatch(r"[0-9]{1,2}",k):
                    return False
                if field=="results":
                    if type(v) is not int or v not in (1,2):
                        return False
                elif not re.fullmatch(r"[0-5]",str(v)):
                    return False
    for k,path in data.get("rotationPaths",{}).items():
        if not valid_plan(k) or not isinstance(path,str) or not re.fullmatch(r"[0-5]{1,60}",path):
            return False
    for record in data.get("history",[]):
        if not isinstance(record,dict) or not isinstance(record.get("names"),list):
            return False
        if "type" in record and record["type"] not in DISCIPLINES:
            return False
        n=len(record["names"])
        if "opening" in record and (n!=2 or not valid_opening(record["opening"])):
            return False
        if not (1<=n<=6 and valid_names(record["names"],n)
                and valid_scores(record.get("manual"),n) and isinstance(record.get("entries"),list)
                and valid_scores(record.get("points"),n,max(10100,9999+len(record["entries"])))
                and type(record.get("time")) is int
                and isinstance(record.get("uid"),str) and isinstance(record.get("kind"),str)):
            return False
        for match in record["entries"]:
            if not (isinstance(match,dict) and match.get("side") in (1,2)
                    and isinstance(match.get("g"),str)
                    and re.fullmatch(r"[0-5]{3}([0-5]{2})?",match["g"])):
                return False
        if not valid_sequence(record.get("sequence",[]),n,record["entries"]):
            return False
    return True


def encode(data):
    return json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode()


def connect_db(cfg):
    import pymysql
    return pymysql.connect(**cfg, charset="utf8mb4", connect_timeout=5,
                          read_timeout=10, write_timeout=10, autocommit=False)


class Board:
    def __init__(self, factory, initialize=False):
        self.factory = factory
        self.initialize = initialize

    def exchange(self, revision, data=None):
        with closing(self.factory()) as con, closing(con.cursor()) as cur:
            if self.initialize:
                cur.execute("CREATE TABLE IF NOT EXISTS scoreboard_state ("
                            "id TINYINT PRIMARY KEY, rev BIGINT NOT NULL, payload LONGTEXT NOT NULL,"
                            "modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                            ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")
                cur.execute("INSERT IGNORE INTO scoreboard_state (id,rev,payload) VALUES (1,0,'null')")
                con.commit()
                self.initialize=False
            if data is not None:
                blob=encode(data)
                if len(blob)>LIMIT:
                    raise OverflowError()
                cur.execute("UPDATE scoreboard_state SET rev=rev+1,payload=%s WHERE id=1 AND rev=%s",
                            (blob.decode(),revision))
                if cur.rowcount!=1:
                    con.rollback()
                    return {"conflict":True}
                con.commit()
                return {"revision":revision+1}
            # One SELECT keeps revision and payload consistent even under READ COMMITTED.
            cur.execute("SELECT rev, CASE WHEN rev=%s THEN NULL ELSE payload END "
                        "FROM scoreboard_state WHERE id=1",(revision,))
            row=cur.fetchone()
            if row is None:
                raise MissingBoard()
            result={"revision":row[0]}
            if revision!=row[0]:
                try:
                    state=json.loads(row[1])
                except (ValueError,TypeError):
                    raise InvalidBoard() from None
                if not (state is None and row[0]==0) and not valid_state(state):
                    raise InvalidBoard()
                result["data"]=state
            return result


def make_app(board):
    def app(env, start_response):
        def send(status, value, mime="application/json"):
            payload=value if isinstance(value,bytes) else encode(value)
            start_response(str(status)+" "+STATUS[status],[
                ("Content-Type",mime+"; charset=utf-8"),("Content-Length",str(len(payload))),
                ("Cache-Control","no-store"),("X-Content-Type-Options","nosniff"),
                ("Referrer-Policy","no-referrer"),
                ("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'self'")])
            return [payload]
        if env.get("REMOTE_ADDR")!=INGRESS:
            return send(403,{"error":"ingress_only"})
        path=env.get("PATH_INFO") or "/"
        method=env.get("REQUEST_METHOD")
        if path in STATIC and method=="GET":
            filename,mime=STATIC[path]
            return send(200,(HERE/filename).read_bytes(),mime)
        if path!="/api/state":
            return send(404,{"error":"not_found"})
        if method!="POST":
            return send(405,{"error":"post_only"})
        if env.get("CONTENT_TYPE","").split(";")[0].strip().lower()!="application/json":
            return send(415,{"error":"json_only"})
        if env.get("HTTP_X_SCOREBOARD")!="1":
            return send(403,{"error":"request_header"})
        try:
            length=int(env.get("CONTENT_LENGTH") or "0")
            if length>LIMIT+1024:
                return send(413,{"error":"limit"})
            if length<=0:
                raise ValueError()
            req=json.loads(env["wsgi.input"].read(length))
            if not isinstance(req,dict) or set(req)-{"revision","data"}:
                raise ValueError()
            revision=req.get("revision")
            if type(revision) is not int or not -1<=revision<2**53:
                raise ValueError()
            if "data" in req and (revision<0 or not valid_state(req["data"])):
                return send(422,{"error":"invalid_state"})
        except (ValueError,TypeError,RecursionError):
            return send(400,{"error":"invalid_request"})
        if board is None:
            return send(503,{"error":"configuration"})
        try:
            return send(200,board.exchange(revision,req.get("data")))
        except OverflowError:
            return send(413,{"error":"limit"})
        except MissingBoard:
            return send(503,{"error":"missing_board"})
        except InvalidBoard:
            return send(503,{"error":"incompatible"})
        except Exception as exc:
            code=exc.args[0] if exc.args and type(exc.args[0]) is int else 0
            reason={1045:"credentials",1044:"permissions",1142:"permissions",
                    1049:"database",1146:"missing_board"}.get(code,"connection")
            LOG.warning("MariaDB operation failed (%s, %s)",type(exc).__name__,code)
            return send(503,{"error":reason})
    return app


if __name__=="__main__":
    from waitress import serve
    logging.basicConfig(level=logging.INFO)
    try:
        cfg,init=settings()
        store=Board(lambda:connect_db(cfg),init)
    except (OSError,ValueError,TypeError):
        store=None
        LOG.warning("Missing or invalid app options. Set DB credentials and restart the app.")
    if os.getuid()==0:
        os.setgroups([])
        os.setgid(65534)
        os.setuid(65534)
    serve(make_app(store),host="0.0.0.0",port=8099,threads=4,
          max_request_body_size=LIMIT+2048,clear_untrusted_proxy_headers=True)
