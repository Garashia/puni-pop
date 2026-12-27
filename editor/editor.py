#!/usr/bin/env python3
"""PUNI POP map studio. Python 3.10+, no pip dependencies."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import mimetypes
import os
from pathlib import Path
import re
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "docs"
MAX_FILE = 2 * 1024 * 1024
COUNT = 1600
THEMES = ("meadow", "sunset", "candy", "night")
KINDS = set("""
block ice crumble move ramp crate gate hazard wind spinner enemy spring boost pool
switch plate portal checkpoint gem goal sign tree flower rock flag mushroom coin windmill fence path
""".split())
WRITE_LOCK = threading.Lock()


def number(value, low=-10000, high=10000) -> bool:
    return type(value) in (int, float) and low <= value <= high


def decode(data):
    """Reject ambiguous keys and non-finite JSON instead of dropping content."""
    def object_pairs(pairs):
        result = dict(pairs)
        if len(pairs) != len(result):
            raise ValueError("同じオブジェクトの中でキーが重複しています。")
        return result

    def parse_float(value):
        result = float(value)
        if not math.isfinite(result):
            raise ValueError("無限大は指定できません。")
        return result

    if isinstance(data, bytes):
        data = data.decode("utf-8-sig")
    val = json.loads(data, object_pairs_hook=object_pairs,
                     parse_float=parse_float, parse_constant=parse_float)
    # Lone UTF-16 surrogates cannot be exported as UTF-8.
    json.dumps(val, ensure_ascii=False).encode("utf8")
    return val


def encode(data) -> bytes:
    return (json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode()


def inspect_map(data):
    """Return structural errors and advisory game-design warnings separately."""
    errors, notes = [], []
    if not isinstance(data, dict):
        return ["マップ全体を JSON オブジェクトで囲んでください。"], notes
    if type(data.get("version")) is not int or data["version"] != 1:
        errors.append("version は 1 を指定してください。")
    if not isinstance(data.get("name"), str) or not data["name"].strip():
        errors.append("マップ名を入力してください。")
    if not isinstance(data.get("author", ""), str):
        errors.append("作者名は文字列で指定してください。")
    if data.get("theme") not in THEMES:
        errors.append("テーマを選んでください。")
    need = data.get("need")
    if type(need) is not int or not 0 <= need <= COUNT:
        errors.append(f"必要数は 0～{COUNT} の整数です。")
    spawn = data.get("spawn")
    if not (isinstance(spawn, list) and len(spawn) == 3 and all(map(number, spawn))):
        errors.append("spawn は [x, y, z] で指定します。各値は ±10000 以内です。")
    items = data.get("objects")
    if not isinstance(items, list) or len(items) > COUNT:
        return errors + [f"objects は {COUNT} 件以内の配列にしてください。"], notes

    ids, triggers, gates = set(), set(), set()
    gems, goals, portals = 0, 0, {}
    for i, obj in enumerate(items):
        key = f"objects[{i}]"
        if not isinstance(obj, dict):
            errors.append(f"{key} はオブジェクトで指定します。")
            continue
        ref = obj.get("id")
        if not isinstance(ref, str) or not ref.strip() or ref in ids:
            errors.append(f"{key} の ID が未設定か、重複しています。")
        else:
            ids.add(ref)
            key = ref
        kind = obj.get("type")
        if not isinstance(kind, str) or not kind:
            errors.append(f"{key} の種類が不正です。")
            continue
        if kind not in KINDS:
            notes.append(f"{key} は未対応の種類「{kind}」です。保存時に保持します。")
        for name in ("x", "y", "z", "dx", "dy", "dz"):
            if (name in "xyz" or name in obj) and not number(obj.get(name)):
                errors.append(f"{key} の {name} は ±10000 以内の数値です。")
        for name, lo, hi in (("w", .05, 500), ("h", .05, 500), ("d", .05, 500),
                             ("power", 1, 60), ("period", .3, 300)):
            if name in obj and not number(obj[name], lo, hi):
                errors.append(f"{key} の {name} は {lo}～{hi} の数値です。")
        if "dir" in obj and (not number(obj["dir"]) or obj["dir"] not in (0, 90, 180, 270)):
            errors.append(f"{key} の向きは 0・90・180・270 のいずれかです。")
        if "color" in obj and (not isinstance(obj["color"], str)
                               or not re.fullmatch(r"#[0-9a-fA-F]{6}", obj["color"])):
            errors.append(f"{key} の色は #rrggbb で指定します。")
        for name in ("target", "channel", "text"):
            if name in obj and not isinstance(obj[name], str):
                errors.append(f"{key} の {name} は文字列で指定します。")
        channel = obj.get("channel")
        if kind in ("gate", "switch", "plate"):
            if isinstance(channel, str) and channel.strip():
                (gates if kind == "gate" else triggers).add(channel)
            else:
                notes.append(f"{key} のチャンネルを指定してください。")
        if kind == "portal" and isinstance(obj.get("target", ""), str):
            portals[key] = obj.get("target")
        gems += kind == "gem"
        goals += kind == "goal"
    for a, b in portals.items():
        if b == a or b not in ids:
            notes.append(f"{a} の行き先に別のオブジェクトの ID を指定してください。")
    for channel in sorted(gates - triggers):
        notes.append(f"チャンネル {channel} にスイッチか感圧板がありません。")
    if not goals:
        notes.append("ゴールが未配置です。")
    if type(need) is int and need > gems:
        notes.append(f"金のしずくの必要数 {need} 個に対し、配置済みは {gems} 個です。")
    if not errors and len(encode(data)) > MAX_FILE:
        errors.append("整形後のデータが 2 MiB を超えます。")
    return errors, notes


def generate(spec):
    """Build a grid, staircase, radial ring or helix with common per-item fields."""
    if not isinstance(spec, dict) or not isinstance(spec.get("item"), dict):
        raise ValueError("原型を指定してください。")
    kind, item = spec.get("mode"), spec["item"]
    if kind not in ("grid", "stairs", "ring", "helix") or item.get("type") not in KINDS:
        raise ValueError("配置方法とパーツを選んでください。")
    count = spec.get("count", 5)
    rows = spec.get("rows", 1) if kind == "grid" else 1
    if not all(type(n) is int and 1 <= n <= 128 for n in (count, rows)) or count * rows > 400:
        raise ValueError("列と行は各 1～128、合計 400 個までです。")
    step, width = spec.get("step", 3), spec.get("width", 3)
    rise, radius = spec.get("rise", .5), spec.get("radius", 6)
    angle, turn = spec.get("angle", 0), spec.get("turn", 45)
    if not all(number(n, -500, 500) for n in (step, width, rise, radius, angle, turn)):
        raise ValueError("間隔・高さ・半径・角度は ±500 以内です。")
    start = math.radians(angle)
    result = []
    for row in range(rows):
        for i in range(count):
            if kind in ("ring", "helix"):
                phase = start + i * (2 * math.pi / count if kind == "ring" else math.radians(turn))
                x, z = radius * math.sin(phase), -radius * math.cos(phase)
            else:
                x = i * step * math.sin(start) + row * width * math.cos(start)
                z = -i * step * math.cos(start) + row * width * math.sin(start)
            y = i * rise if kind in ("stairs", "helix") else 0
            result.append(dict(item, x=round(x, 4), y=round(y, 4), z=round(z, 4),
                               id=f"item{len(result) + 1}"))
    return result


def map_path(directory, filename):
    if not isinstance(filename, str) or not re.fullmatch(r"[\w -][\w .-]{0,95}\.gamemap", filename):
        raise ValueError("ファイル名には英数字・日本語・空白・ハイフン・下線・ピリオドを使えます。")
    path = directory / filename
    if path.is_symlink() or filename.startswith(" ") or filename.split(".")[0].upper() in (
        {"CON", "PRN", "AUX", "NUL"} | {f"{prefix}{i}" for prefix in ("COM", "LPT") for i in range(1, 10)}
    ):
        raise ValueError("このファイル名は使えません。")
    return path


def revision(path):
    if not path.exists():
        return None
    if not path.is_file() or path.stat().st_size > MAX_FILE:
        raise ValueError("2 MiB 以内の通常ファイルのみ開けます。")
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Conflict(Exception):
    pass


def save_map(path, value, previous):
    errors, notes = inspect_map(value)
    if errors:
        raise ValueError("\n".join(errors[:6]))
    data = encode(value)
    with WRITE_LOCK:
        if revision(path) != previous:
            raise Conflict("同名ファイルがあるか、別の場所で更新されました。開き直すか、別名で保存してください。")
        temp = None
        try:
            with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".puni-", delete=False) as stream:
                temp = Path(stream.name)
                stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            temp.replace(path)
        finally:
            if temp:
                temp.unlink(missing_ok=True)
    return {"revision": hashlib.sha256(data).hexdigest(), "warnings": notes}


class Handler(BaseHTTPRequestHandler):
    server_version = "PuniStudio/1"

    def send(self, data, status=200, mime="application/json; charset=utf-8"):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.handle_route(False)

    def do_POST(self):
        self.handle_route(True)

    def handle_route(self, post):
        try:
            host = self.headers.get("Host", "")
            if host not in {f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"}:
                return self.send({"error": "不正なホストです。"}, 403)
            if self.headers.get("Origin", f"http://{host}") != f"http://{host}":
                return self.send({"error": "別のサイトからのアクセスは禁止です。"}, 403)
            parts = urlsplit(self.path)
            route = unquote(parts.path)
            roots = {"user": self.server.maps, "sample": WEB / "maps"}
            if post:
                size = int(self.headers.get("Content-Length", "0"))
                if self.headers.get_content_type() != "application/json" or not 1 <= size <= MAX_FILE + 4096:
                    return self.send({"error": "2 MiB 以内の JSON を送信してください。"}, 400)
                payload = decode(self.rfile.read(size))
                if route == "/api/check":
                    errors, warnings = inspect_map(payload)
                    return self.send({"errors": errors, "warnings": warnings})
                if route == "/api/generate":
                    return self.send(generate(payload))
                if route == "/api/save" and isinstance(payload, dict):
                    path = map_path(roots["user"], payload.get("name"))
                    return self.send(save_map(path, payload.get("map"), payload.get("revision")))
            elif route == "/api/maps":
                available = []
                for source, directory in roots.items():
                    for path in sorted(directory.glob("*.gamemap")):
                        if path.is_file() and not path.is_symlink():
                            available.append({"name": path.name, "source": source})
                return self.send(available)
            elif route == "/api/open":
                args = parse_qs(parts.query)
                source, filename = args["source"][0], args["name"][0]
                path = map_path(roots[source], filename)
                with WRITE_LOCK:
                    rev = revision(path)
                    if rev is not None:
                        return self.send({"map": decode(path.read_bytes()), "revision": rev})
            else:
                if route in ("/editor", "/editor/"):
                    file = HERE / "index.html"
                elif route in ("/editor/studio.js", "/editor/studio.css", "/editor/scene.js"):
                    file = HERE / route[8:]
                else:
                    file = (WEB / (route.lstrip("/") or "index.html")).resolve()
                    if WEB not in file.parents:
                        return self.send({"error": "不正なパスです。"}, 403)
                if file.is_file():
                    mime = {".js": "text/javascript", ".gamemap": "application/json"}.get(
                        file.suffix, mimetypes.guess_type(file.name)[0] or "application/octet-stream")
                    return self.send(file.read_bytes(), mime=mime)
            return self.send({"error": "ファイルが見つかりません。"}, 404)
        except Conflict as exc:
            self.send({"error": str(exc)}, 409)
        except (ValueError, TypeError, KeyError, RecursionError, OSError) as exc:
            self.send({"error": f"データを処理できません。{exc}"}, 400)


def main():
    parser = argparse.ArgumentParser(description="PUNI POP マップエディタ")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--maps", type=Path, default=HERE / "maps", help="保存先")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--check", type=Path, nargs="+", help=".gamemap を検査")
    args = parser.parse_args()
    if args.check:
        failed = False
        for file in args.check:
            try:
                if file.stat().st_size > MAX_FILE:
                    raise ValueError("2 MiB を超えています。")
                errors, notes = inspect_map(decode(file.read_bytes()))
            except (ValueError, OSError, RecursionError) as exc:
                errors, notes = [str(exc)], []
            print(f"{file} : {'NG' if errors else 'OK'}")
            for label, entries in [("エラー", errors), ("注意", notes)]:
                for message in entries:
                    print(f"  {label}  {message}")
            failed |= bool(errors)
        return int(failed)
    args.maps.mkdir(exist_ok=True, parents=True)
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.maps = args.maps.resolve()
        url = f"http://127.0.0.1:{server.server_port}/editor/"
        print(f"PUNI POP · Map Studio   {url}\n保存先   {server.maps}\nCtrl+C で終了", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
