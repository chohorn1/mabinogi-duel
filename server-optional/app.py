"""마비노기 듀얼: 에린 아레나 — backend (Flask + SQLite).

- GET  /api/load            : static metadata only (never changes between runs)
- GET  /api/me              : my profile row (uid from X-User) + role (X-User-Role)
- POST /api/profile         : change nickname
- GET  /api/rank            : ranking board (rating / wins / losses)
- PvP rooms (polling sync)  : /api/pvp/create | join | state | update | result | leave
- Market (personal shops)   : /api/shop | /api/shop/mine | /api/shop/list | /api/shop/buy | /api/shop/cancel
- Card trades               : /api/trades | /api/trades/create | /api/trades/respond
- Shared decks              : /api/decks | /api/decks/share
- GM stats                  : /api/gm/stats

Note (v11): 부스터 팩 뽑기/보유 팩 개봉은 클라이언트(Core.wallet + Core.rollPack/rollPacks)에서 처리하며,
    ×10 뽑기(최대 10팩 = PACK_BULK_MAX) 한도는 /api/load 의 packBulk.max 로도 알려준다.
"""
import json
import os
import random
import sqlite3
import time

from flask import Flask, jsonify, request, send_from_directory

app = Flask(__name__)
BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get("DATA_DIR", ".")
DB_PATH = os.path.join(DATA_DIR, "duel.db")

START_RATING = 1000
ROOM_TTL = 6 * 3600
CARD_VALUES = {"common": 60, "rare": 150, "epic": 400, "legend": 1200, "hero": 3000, "primordial": 30000}
ATTR_PREFIX = {"G": "g_", "M": "m_", "L": "l_", "D": "d_", "N": "n_"}
CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def db():
    conn = sqlite3.connect(DB_PATH, timeout=8.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    conn.execute("PRAGMA busy_timeout=8000")
    return conn


def init(conn):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS players(
            uid TEXT PRIMARY KEY, name TEXT, rating INTEGER DEFAULT 1000,
            wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, exp INTEGER DEFAULT 0,
            updated REAL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS rooms(
            code TEXT PRIMARY KEY,
            p0uid TEXT, p0name TEXT, p0deck TEXT, p0deckname TEXT,
            p1uid TEXT, p1name TEXT, p1deck TEXT, p1deckname TEXT,
            state TEXT, version INTEGER DEFAULT 0, status TEXT DEFAULT 'waiting',
            result TEXT, created REAL, updated REAL
        );
        CREATE TABLE IF NOT EXISTS listings(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT, seller_name TEXT, card_id TEXT, card_name TEXT,
            attr TEXT, rarity TEXT, price INTEGER, status TEXT DEFAULT 'open',
            buyer_uid TEXT, buyer_name TEXT, created REAL, sold_at REAL
        );
        CREATE TABLE IF NOT EXISTS trades(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            from_uid TEXT, from_name TEXT, to_name TEXT,
            offer_card TEXT, offer_name TEXT, want_card TEXT, want_name TEXT,
            message TEXT, status TEXT DEFAULT 'pending', created REAL, updated REAL
        );
        CREATE TABLE IF NOT EXISTS decks(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT, author_name TEXT, name TEXT, cards TEXT, created REAL
        );
        CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, val TEXT);
        """
    )


def with_write(fn, tries=6):
    last = None
    for i in range(tries):
        conn = db()
        try:
            init(conn)
            conn.execute("BEGIN IMMEDIATE")
            out = fn(conn)
            conn.execute("COMMIT")
            return out
        except sqlite3.OperationalError as exc:
            last = exc
            try:
                conn.execute("ROLLBACK")
            except Exception:
                pass
            time.sleep(0.05 + 0.05 * i)
        finally:
            conn.close()
    raise last


def read(fn):
    conn = db()
    try:
        init(conn)
        return fn(conn)
    finally:
        conn.close()


def who():
    uid = request.headers.get("X-User") or ""
    role = (request.headers.get("X-User-Role") or "member").strip() or "member"
    if not uid:
        body = request.get_json(silent=True) or {}
        uid = body.get("uid") or request.args.get("uid") or ""
    if not uid:
        uid = "anon"
    return uid, role


def body():
    return request.get_json(silent=True) or {}


def now():
    return time.time()


def ensure_player(conn, uid, role="member"):
    row = conn.execute("SELECT * FROM players WHERE uid=?", (uid,)).fetchone()
    if not row:
        name = "모험가"
        if role == "owner":
            name = "에린의 모험가"
        conn.execute("INSERT INTO players(uid,name,rating,wins,losses,exp,updated) VALUES(?,?,?,?,?,?,?)",
                     (uid, name, START_RATING, 0, 0, 0, now()))
        row = conn.execute("SELECT * FROM players WHERE uid=?", (uid,)).fetchone()
    return row


def player_json(row, role=None):
    d = {"uid": row["uid"], "name": row["name"], "rating": row["rating"], "wins": row["wins"],
         "losses": row["losses"], "exp": row["exp"], "updated": row["updated"]}
    if role is not None:
        d["role"] = role
    return d


def room_json(r, include_state=True):
    out = {
        "code": r["code"], "status": r["status"], "version": r["version"],
        "p0": {"uid": r["p0uid"], "name": r["p0name"], "deckName": r["p0deckname"], "deck": json.loads(r["p0deck"] or "[]")} if r["p0uid"] else None,
        "p1": {"uid": r["p1uid"], "name": r["p1name"], "deckName": r["p1deckname"], "deck": json.loads(r["p1deck"] or "[]")} if r["p1uid"] else None,
        "result": json.loads(r["result"]) if r["result"] else None,
        "updated": r["updated"],
    }
    if include_state:
        out["state"] = json.loads(r["state"]) if r["state"] else None
    return out


# ------------------------------------------------------------------ static
@app.get("/")
def index():
    return send_from_directory(BASE, "index.html")


@app.get("/assets/<path:sub>")
def assets(sub):
    return send_from_directory(os.path.join(BASE, "assets"), sub)


@app.get("/api/load")
def load():
    """Static metadata only — nothing here changes between runs."""
    return jsonify({
        "app": "마비노기 듀얼: 에린 아레나",
        "version": 1,
        "features": ["story", "quick", "arena", "pvp", "missions", "market", "trade", "ranking", "gm", "pack_bulk"],
        "cardValues": CARD_VALUES,
        "packBulk": {"max": 10, "note": "×10 뽑기 — 한 번에 최대 10팩(10회) 구매·개봉, 보유 팩은 10개 미만이면 보유분 전체"},
        "serverTime": None,
    })


# ------------------------------------------------------------------ profile
@app.get("/api/me")
def me():
    uid, role = who()

    def fn(conn):
        row = ensure_player(conn, uid, role)
        return row

    row = with_write(fn)
    return jsonify(player_json(row, role))


@app.post("/api/profile")
def profile():
    uid, role = who()
    b = body()
    name = str(b.get("name") or "").strip()[:16] or "모험가"
    exp = int(b.get("exp") or 0)

    def fn(conn):
        ensure_player(conn, uid, role)
        conn.execute("UPDATE players SET name=?, exp=?, updated=? WHERE uid=?", (name, exp, now(), uid))
        return conn.execute("SELECT * FROM players WHERE uid=?", (uid,)).fetchone()

    row = with_write(fn)
    return jsonify(player_json(row, role))


@app.get("/api/rank")
def rank():
    uid, role = who()

    def fn(conn):
        ensure_player(conn, uid, role)
        rows = conn.execute("SELECT * FROM players WHERE wins+losses>0 OR uid=? ORDER BY rating DESC, wins DESC, updated ASC LIMIT 50", (uid,)).fetchall()
        allr = conn.execute("SELECT uid FROM players ORDER BY rating DESC, wins DESC, updated ASC").fetchall()
        my_rank = 0
        for i, r in enumerate(allr):
            if r["uid"] == uid:
                my_rank = i + 1
                break
        me_row = conn.execute("SELECT * FROM players WHERE uid=?", (uid,)).fetchone()
        return {"list": [player_json(r) for r in rows], "myRank": my_rank, "me": player_json(me_row)}

    return jsonify(read(fn))


# ------------------------------------------------------------------ shared decks
@app.get("/api/decks")
def decks_list():
    def fn(conn):
        rows = conn.execute("SELECT * FROM decks ORDER BY id DESC LIMIT 30").fetchall()
        return [{"id": r["id"], "name": r["name"], "author": r["author_name"], "cards": json.loads(r["cards"]), "created": r["created"]} for r in rows]

    return jsonify(decks=read(fn))


@app.post("/api/decks/share")
def decks_share():
    uid, role = who()
    b = body()
    name = str(b.get("name") or "이름 없는 덱").strip()[:24]
    cards = [str(c)[:24] for c in (b.get("cards") or [])][:12]
    if len(cards) != 12:
        return jsonify(ok=False, error="need_12_cards"), 400

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        cur = conn.execute("INSERT INTO decks(uid, author_name, name, cards, created) VALUES(?,?,?,?,?)",
                           (uid, prow["name"], name, json.dumps(cards), now()))
        return cur.lastrowid

    did = with_write(fn)
    return jsonify(ok=True, id=did)


# ------------------------------------------------------------------ PvP rooms
def _new_code(conn):
    for _ in range(30):
        code = "".join(random.choice(CODE_CHARS) for _ in range(4))
        if not conn.execute("SELECT 1 FROM rooms WHERE code=?", (code,)).fetchone():
            return code
    return str(int(now()))[-6:]


@app.post("/api/pvp/create")
def pvp_create():
    uid, role = who()
    b = body()
    deck = [str(c)[:24] for c in (b.get("deck") or [])][:12]
    deckname = str(b.get("deckName") or "나의 덱")[:24]
    if len(deck) != 12:
        return jsonify(ok=False, error="need_12_cards"), 400

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        conn.execute("DELETE FROM rooms WHERE updated < ?", (now() - ROOM_TTL,))
        code = _new_code(conn)
        conn.execute(
            "INSERT INTO rooms(code,p0uid,p0name,p0deck,p0deckname,state,version,status,created,updated) VALUES(?,?,?,?,?,NULL,0,'waiting',?,?)",
            (code, uid, prow["name"], json.dumps(deck), deckname, now(), now()))
        return conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()

    r = with_write(fn)
    return jsonify(ok=True, room=room_json(r))


@app.post("/api/pvp/join")
def pvp_join():
    uid, role = who()
    b = body()
    code = str(b.get("code") or "").strip().upper()[:8]
    deck = [str(c)[:24] for c in (b.get("deck") or [])][:12]
    deckname = str(b.get("deckName") or "나의 덱")[:24]
    if not code:
        return jsonify(ok=False, error="no_code"), 400
    if len(deck) != 12:
        return jsonify(ok=False, error="need_12_cards"), 400

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not r:
            return {"ok": False, "error": "no_room"}
        if r["p0uid"] == uid:
            return {"ok": False, "error": "same_user"}
        if r["p1uid"] and r["p1uid"] != uid:
            return {"ok": False, "error": "room_full"}
        if r["p1uid"] == uid:
            return {"ok": True, "room": room_json(r)}
        if r["status"] != "waiting":
            return {"ok": False, "error": "already_started"}
        conn.execute("UPDATE rooms SET p1uid=?, p1name=?, p1deck=?, p1deckname=?, updated=? WHERE code=?",
                     (uid, prow["name"], json.dumps(deck), deckname, now(), code))
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        return {"ok": True, "room": room_json(r)}

    return jsonify(with_write(fn))


@app.get("/api/pvp/state")
def pvp_state():
    code = str(request.args.get("code") or "").strip().upper()[:8]

    def fn(conn):
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not r:
            return {"ok": False, "error": "no_room"}
        return {"ok": True, "room": room_json(r)}

    return jsonify(read(fn))


@app.post("/api/pvp/update")
def pvp_update():
    uid, role = who()
    b = body()
    code = str(b.get("code") or "").strip().upper()[:8]
    try:
        version = int(b.get("version"))
    except Exception:
        return jsonify(ok=False, error="bad_version"), 400
    state = b.get("state")
    if not isinstance(state, dict):
        return jsonify(ok=False, error="bad_state"), 400
    payload = json.dumps(state, ensure_ascii=False)

    def fn(conn):
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not r:
            return {"ok": False, "error": "no_room"}
        if uid not in (r["p0uid"], r["p1uid"]):
            return {"ok": False, "error": "not_member"}
        if r["version"] != version:
            return {"ok": False, "conflict": True, "room": room_json(r)}
        status = "done" if state.get("winner") is not None else "playing"
        conn.execute("UPDATE rooms SET state=?, version=?, status=?, updated=? WHERE code=?",
                     (payload, version + 1, status, now(), code))
        r2 = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        return {"ok": True, "version": r2["version"], "status": r2["status"]}

    return jsonify(with_write(fn))


@app.post("/api/pvp/result")
def pvp_result():
    uid, role = who()
    b = body()
    code = str(b.get("code") or "").strip().upper()[:8]
    winner = str(b.get("winnerUid") or "")

    def fn(conn):
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not r:
            return {"ok": False, "error": "no_room"}
        if r["result"]:
            return {"ok": True, "result": json.loads(r["result"])}
        if not r["p1uid"]:
            return {"ok": False, "error": "no_opponent"}
        if winner not in (r["p0uid"], r["p1uid"]):
            return {"ok": False, "error": "bad_winner"}
        lose_uid = r["p1uid"] if winner == r["p0uid"] else r["p0uid"]
        p0 = ensure_player(conn, r["p0uid"])
        p1 = ensure_player(conn, r["p1uid"])
        pmap = {r["p0uid"]: p0, r["p1uid"]: p1}
        wrow, lrow = pmap[winner], pmap[lose_uid]
        K = 24
        ew = 1.0 / (1.0 + 10 ** ((lrow["rating"] - wrow["rating"]) / 400.0))
        dw = int(round(K * (1 - ew)))
        dl = -int(round(K * (1 - ew) * (wrow["rating"] > lrow["rating"] and 1.0 or 1.0)))
        # simpler symmetric: winner +dw (min 8), loser -dw
        dw = max(8, dw)
        conn.execute("UPDATE players SET rating=?, wins=?, updated=? WHERE uid=?", (wrow["rating"] + dw, wrow["wins"] + 1, now(), winner))
        conn.execute("UPDATE players SET rating=?, losses=?, updated=? WHERE uid=?", (max(0, lrow["rating"] - dw), lrow["losses"] + 1, now(), lose_uid))
        res = {"winnerUid": winner, "loserUid": lose_uid, "delta": dw,
               "ratings": {winner: wrow["rating"] + dw, lose_uid: max(0, lrow["rating"] - dw)}}
        conn.execute("UPDATE rooms SET result=?, status='done', updated=? WHERE code=?", (json.dumps(res), now(), code))
        return {"ok": True, "result": res}

    return jsonify(with_write(fn))


@app.post("/api/pvp/leave")
def pvp_leave():
    uid, role = who()
    code = str(body().get("code") or "").strip().upper()[:8]

    def fn(conn):
        r = conn.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not r:
            return {"ok": True}
        if r["p0uid"] == uid and r["status"] == "waiting":
            conn.execute("DELETE FROM rooms WHERE code=?", (code,))
        elif r["p1uid"] == uid and r["status"] in ("waiting", "playing"):
            conn.execute("UPDATE rooms SET p1uid=NULL, p1name=NULL, p1deck=NULL, p1deckname=NULL, updated=? WHERE code=?", (now(), code))
        return {"ok": True}

    return jsonify(with_write(fn))


# ------------------------------------------------------------------ market (personal shops)
@app.get("/api/shop")
def shop_list():
    attr = str(request.args.get("attr") or "").strip()[:4]
    rarity = str(request.args.get("rarity") or "").strip()[:16]
    q = str(request.args.get("q") or "").strip()[:24]

    def fn(conn):
        sql = "SELECT * FROM listings WHERE status='open'"
        args = []
        if attr:
            sql += " AND attr=?"
            args.append(attr)
        if rarity:
            sql += " AND rarity=?"
            args.append(rarity)
        if q:
            sql += " AND card_name LIKE ?"
            args.append("%" + q + "%")
        sql += " ORDER BY price ASC, id DESC LIMIT 100"
        rows = conn.execute(sql, args).fetchall()
        return [dict(r) for r in rows]

    return jsonify(listings=read(fn))


@app.get("/api/shop/mine")
def shop_mine():
    uid, role = who()

    def fn(conn):
        rows = conn.execute("SELECT * FROM listings WHERE uid=? ORDER BY id DESC LIMIT 60", (uid,)).fetchall()
        return [dict(r) for r in rows]

    return jsonify(listings=read(fn))


@app.post("/api/shop/list")
def shop_sell():
    uid, role = who()
    b = body()
    card_id = str(b.get("card") or "").strip()[:24]
    card_name = str(b.get("name") or "").strip()[:24]
    attr = str(b.get("attr") or "").strip()[:4]
    rarity = str(b.get("rarity") or "").strip()[:16]
    try:
        price = int(b.get("price") or 0)
    except Exception:
        price = 0
    if not card_id:
        return jsonify(ok=False, error="no_card"), 400
    if price < 10 or price > 99999:
        return jsonify(ok=False, error="bad_price"), 400

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        cnt = conn.execute("SELECT COUNT(*) c FROM listings WHERE uid=? AND status='open'", (uid,)).fetchone()["c"]
        if cnt >= 20:
            return {"ok": False, "error": "too_many"}
        cur = conn.execute(
            "INSERT INTO listings(uid,seller_name,card_id,card_name,attr,rarity,price,status,created) VALUES(?,?,?,?,?,?,?,'open',?)",
            (uid, prow["name"], card_id, card_name, attr, rarity, price, now()))
        return {"ok": True, "id": cur.lastrowid}

    return jsonify(with_write(fn))


@app.post("/api/shop/buy")
def shop_buy():
    uid, role = who()
    bid = body().get("id")

    def fn(conn):
        try:
            row = conn.execute("SELECT * FROM listings WHERE id=?", (int(bid),)).fetchone()
        except Exception:
            return {"ok": False, "error": "bad_id"}
        if not row:
            return {"ok": False, "error": "no_listing"}
        if row["status"] != "open":
            return {"ok": False, "error": "not_open"}
        if row["uid"] == uid:
            return {"ok": False, "error": "own_listing"}
        prow = ensure_player(conn, uid, role)
        conn.execute("UPDATE listings SET status='sold', buyer_uid=?, buyer_name=?, sold_at=? WHERE id=?",
                     (uid, prow["name"], now(), row["id"]))
        return {"ok": True, "listing": dict(row)}

    return jsonify(with_write(fn))


@app.post("/api/shop/cancel")
def shop_cancel():
    uid, role = who()
    lid = body().get("id")

    def fn(conn):
        try:
            row = conn.execute("SELECT * FROM listings WHERE id=?", (int(lid),)).fetchone()
        except Exception:
            return {"ok": False, "error": "bad_id"}
        if not row or row["uid"] != uid:
            return {"ok": False, "error": "not_owner"}
        if row["status"] != "open":
            return {"ok": False, "error": "not_open"}
        conn.execute("UPDATE listings SET status='cancelled' WHERE id=?", (row["id"],))
        return {"ok": True}

    return jsonify(with_write(fn))


# ------------------------------------------------------------------ trades
@app.get("/api/trades")
def trades_list():
    uid, role = who()

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        incoming = conn.execute("SELECT * FROM trades WHERE to_name=? AND from_uid!=? ORDER BY id DESC LIMIT 40", (prow["name"], uid)).fetchall()
        outgoing = conn.execute("SELECT * FROM trades WHERE from_uid=? ORDER BY id DESC LIMIT 40", (uid,)).fetchall()
        return {"ok": True, "incoming": [dict(r) for r in incoming], "outgoing": [dict(r) for r in outgoing], "name": prow["name"]}

    return jsonify(read(fn))


@app.post("/api/trades/create")
def trades_create():
    uid, role = who()
    b = body()
    to_name = str(b.get("toName") or "").strip()[:16]
    offer = str(b.get("offerCard") or "").strip()[:24]
    want = str(b.get("wantCard") or "").strip()[:24]
    msg = str(b.get("message") or "").strip()[:60]
    if not to_name or not offer or not want:
        return jsonify(ok=False, error="missing"), 400

    def fn(conn):
        prow = ensure_player(conn, uid, role)
        if prow["name"] == to_name:
            return {"ok": False, "error": "self_trade"}
        cur = conn.execute(
            "INSERT INTO trades(from_uid,from_name,to_name,offer_card,offer_name,want_card,want_name,message,status,created,updated) VALUES(?,?,?,?,?,?,?,?,'pending',?,?)",
            (uid, prow["name"], to_name, offer, str(b.get("offerName") or "")[:24], want, str(b.get("wantName") or "")[:24], msg, now(), now()))
        return {"ok": True, "id": cur.lastrowid}

    return jsonify(with_write(fn))


@app.post("/api/trades/respond")
def trades_respond():
    uid, role = who()
    b = body()
    tid = b.get("id")
    action = str(b.get("action") or "")
    if action not in ("accept", "decline", "cancel"):
        return jsonify(ok=False, error="bad_action"), 400

    def fn(conn):
        try:
            row = conn.execute("SELECT * FROM trades WHERE id=?", (int(tid),)).fetchone()
        except Exception:
            return {"ok": False, "error": "bad_id"}
        if not row:
            return {"ok": False, "error": "no_trade"}
        if row["status"] != "pending":
            return {"ok": False, "error": "not_pending"}
        if action == "cancel":
            if row["from_uid"] != uid:
                return {"ok": False, "error": "not_owner"}
            conn.execute("UPDATE trades SET status='cancelled', updated=? WHERE id=?", (now(), row["id"]))
            return {"ok": True, "status": "cancelled"}
        prow = ensure_player(conn, uid, role)
        if row["from_uid"] == uid or prow["name"] != row["to_name"]:
            return {"ok": False, "error": "not_recipient"}
        st = "accepted" if action == "accept" else "declined"
        conn.execute("UPDATE trades SET status=?, updated=? WHERE id=?", (st, now(), row["id"]))
        return {"ok": True, "status": st, "trade": dict(row)}

    return jsonify(with_write(fn))


@app.get("/api/gm/stats")
def gm_stats():
    uid, role = who()

    def fn(conn):
        out = {"role": role}
        out["players"] = conn.execute("SELECT COUNT(*) c FROM players").fetchone()["c"]
        out["rooms"] = conn.execute("SELECT COUNT(*) c FROM rooms").fetchone()["c"]
        out["active_listings"] = conn.execute("SELECT COUNT(*) c FROM listings WHERE status='open'").fetchone()["c"]
        out["pending_trades"] = conn.execute("SELECT COUNT(*) c FROM trades WHERE status='pending'").fetchone()["c"]
        return out

    return jsonify(read(fn))


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8765, debug=False)
