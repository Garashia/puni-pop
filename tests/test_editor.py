"""Run from the project root with python3 -B -m unittest discover -s tests."""
import importlib.util
from http.client import HTTPConnection
import json
from pathlib import Path
import tempfile
import threading
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("studio", ROOT / "editor" / "editor.py")
studio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(studio)


def level():
    return {
        "version": 1, "name": "木の島", "author": "A", "theme": "meadow",
        "need": 0, "spawn": [0, 0, 1],
        "objects": [
            {"id": "start", "type": "block", "x": 0, "y": 0, "z": 0, "w": 7, "d": 8, "h": 2},
            {"id": "end", "type": "goal", "x": 0, "y": 0, "z": -2},
        ],
    }


class MapTests(unittest.TestCase):
    def test_shipped_maps(self):
        files = list((ROOT / "docs" / "maps").glob("*.gamemap"))
        self.assertTrue(files)
        for file in files:
            with self.subTest(file=file.name):
                value = studio.decode(file.read_bytes())
                self.assertEqual(studio.inspect_map(value), ([], []))
                self.assertEqual(studio.decode(studio.encode(value)), value)

    def test_invalid(self):
        for key, value in [("version", True), ("name", ""), ("theme", {}), ("need", False),
                           ("author", 22), ("spawn", [0, float("inf"), 0]), ("objects", None)]:
            with self.subTest(field=key):
                self.assertTrue(studio.inspect_map(dict(level(), **{key: value}))[0])
        for key, value in [("x", True), ("y", None), ("w", 0), ("h", 501), ("dir", 45),
                           ("period", .2), ("power", -1), ("color", "red"), ("id", "end")]:
            with self.subTest(field=key):
                m = level()
                m["objects"][0][key] = value
                self.assertTrue(studio.inspect_map(m)[0])
        for text in ['{"x":1,"x":2}', '{"x":NaN}', '{"x":1e900}', '{"x":Infinity}']:
            with self.assertRaises(ValueError):
                studio.decode(text)

    def test_incomplete_map(self):
        m = level()
        m["objects"] = [
            {"id": k, "x": 0, "y": 0, "z": 0, "type": k, **kw}
            for k, kw in [("portal", {"target": "missing"}), ("gate", {"channel": "B"}),
                          ("future", {"attrs": {"notes": [3, 8]}})]
        ]
        m["need"] = 1
        self.assertEqual(studio.inspect_map(m)[0], [])
        self.assertEqual(len(studio.inspect_map(m)[1]), 5)
        self.assertEqual(studio.decode(studio.encode(m)), m)

    def test_pool_format(self):
        m = level()
        pond = {"type": "pool", "id": "pond", "x": 2, "y": 0, "z": 2}
        m["objects"].append(pond)
        self.assertEqual(studio.inspect_map(m), ([], []))
        pond.update(w=3, d=2.5, power=60, color="#32ddec")
        for power in (1, 28.5, 60):
            pond["power"] = power
            self.assertEqual(studio.inspect_map(m), ([], []))
            self.assertEqual(studio.decode(studio.encode(m)), m)
        for key, value in [("power", 0), ("power", 60.01), ("power", True),
                           ("w", 0), ("d", 501), ("color", "cyan")]:
            with self.subTest(field=key, value=value):
                invalid = dict(m, objects=[*m["objects"][:-1], dict(pond, **{key: value})])
                self.assertTrue(studio.inspect_map(invalid)[0])
        pattern = studio.generate({"item": pond, "mode": "grid", "rows": 2, "count": 3})
        self.assertEqual(len(pattern), 6)
        for part in pattern:
            for key in ("type", "w", "d", "power", "color"):
                self.assertEqual(part[key], pond[key])
        self.assertEqual(studio.inspect_map(dict(m, objects=m["objects"] + pattern)), ([], []))

    def test_pattern_generator(self):
        obj = {"type": "block", "w": 3, "h": 2, "d": 4}
        base = {"item": obj, "count": 4, "step": 2, "rise": .75, "angle": 90}
        grid = studio.generate(dict(base, mode="grid", rows=3))
        self.assertEqual(len(grid), 12)
        self.assertEqual((grid[-1]["x"], grid[-1]["y"], grid[-1]["z"]), (6, 0, 6))
        self.assertEqual(studio.generate(dict(base, mode="stairs"))[-1]["y"], 2.25)
        self.assertEqual(studio.generate(dict(base, mode="ring"))[2]["x"], -6)
        helix = studio.generate(dict(base, mode="helix", turn=90))
        self.assertEqual((helix[1]["z"], helix[1]["y"]), (6, .75))
        for invalid in [dict(base, mode="grid", rows=128), dict(base, mode="stairs", count=0),
                        dict(base, mode="invalid")]:
            with self.assertRaises(ValueError):
                studio.generate(invalid)

    def test_save_collision_and_paths(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ["../test.gamemap", "/outside.gamemap", ".gamemap", "invalid.txt", "nul.gamemap"]:
                with self.assertRaises(ValueError):
                    studio.map_path(root, name)
            path = studio.map_path(root, "テスト.gamemap")
            first = studio.save_map(path, level(), None)
            updated = dict(level(), name="第二の島")
            with self.assertRaises(studio.Conflict):
                studio.save_map(path, updated, None)
            self.assertEqual(studio.decode(path.read_bytes()), level())
            studio.save_map(path, updated, first["revision"])
            with self.assertRaises(studio.Conflict):
                studio.save_map(path, level(), first["revision"])
            self.assertEqual(studio.decode(path.read_bytes()), updated)

    def test_local_server(self):
        with tempfile.TemporaryDirectory() as tmp, studio.ThreadingHTTPServer(
                ("127.0.0.1", 0), studio.Handler) as server:
            server.maps = Path(tmp)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                def request(route, body=None, **headers):
                    conn = HTTPConnection("127.0.0.1", server.server_port, timeout=5)
                    headers["Content-Type"] = "application/json"
                    conn.request("POST" if body else "GET", route,
                                 json.dumps(body) if body else None, headers)
                    response = conn.getresponse()
                    result = response.status, response.read()
                    conn.close()
                    return result

                self.assertIn(b"Map Studio", request("/editor/")[1])
                self.assertEqual(request("/editor/editor.py")[0], 404)
                self.assertEqual(request("/%2e%2e/editor/editor.py")[0], 403)
                self.assertEqual(request("/api/maps", Host="unknown.local")[0], 403)
                data = {"name": "sample.gamemap", "map": level()}
                self.assertEqual(request("/api/save", data, Origin="http://example.test")[0], 403)
                self.assertEqual(request("/api/save", data)[0], 200)
                self.assertEqual(request("/api/save", data)[0], 409)
                self.assertEqual(json.loads(request("/api/open?name=sample.gamemap&source=user")[1])["map"], level())
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
