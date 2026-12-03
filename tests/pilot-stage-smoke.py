#!/usr/bin/env python3
"""Exercise the real pinned source sets and local-only staging HTTP servers."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

tool = Path(__file__).resolve().parents[1] / "tools" / "pilot-stage.py"

def run(env, *args):
    subprocess.run([sys.executable, str(tool), *args], env=env, check=True)

def get(url, method="GET"):
    with urlopen(Request(url, method=method), timeout=5) as r:
        return r.read(), dict(r.headers)

def denied(url, method="GET"):
    try:
        get(url, method)
    except HTTPError as e:
        assert e.code in (404, 501), e.code
    else:
        raise AssertionError("Verboden route bereikbaar: " + url)

with tempfile.TemporaryDirectory(prefix="pilot-stage-test-") as home:
    env = {**os.environ, "HOME": home, "GIT_TERMINAL_PROMPT": "0"}
    processes = []
    try:
        for app, port in (("template", 4173), ("vaste-lasten", 4174)):
            run(env, "prepare", app)
            processes.append(subprocess.Popen([sys.executable, str(tool), "serve", app], env=env))
            origin = "http://127.0.0.1:" + str(port)
            for _ in range(100):
                try:
                    get(origin + "/")
                    break
                except (URLError, OSError):
                    if processes[-1].poll() is not None:
                        raise RuntimeError("Pilotserver gestopt")
                    time.sleep(.1)
            else:
                raise RuntimeError("Pilotserver niet gestart")
            folder = Path(home) / "pwa-pilot-2026-12-03" / app
            for phase in ("baseline", "candidate"):
                if phase == "candidate":
                    run(env, "activate", app)
                meta = json.loads((folder / (phase + ".json")).read_text())
                for name, checksum in meta["files"].items():
                    data, headers = get(origin + "/" + name)
                    assert hashlib.sha256(data).hexdigest() == checksum, name
                    assert headers["Cache-Control"] == "no-store"
                    assert headers["X-Content-Type-Options"] == "nosniff"
                assert get(origin + "/")[0] == get(origin + "/index.html")[0]
                assert get(origin + "/sw.js", "HEAD")[0] == b""
                for path in ("/.git/config", "/%2e%2e/active", "/active", "/candidate.json",
                             "/baseline/index.html", "/docs/README.md", "/js/", "/%2fetc/passwd"):
                    denied(origin + path)
                denied(origin + "/", "POST")
                print("PILOT-STAGING PASS", app, phase, meta["commit"], len(meta["files"]),
                      "exacte HTTP-bestanden; verboden routes geweigerd", flush=True)
            result = subprocess.run([sys.executable, str(tool), "activate", app], env=env,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            assert result.returncode != 0, "Downgrade/herhaalde activatie ten onrechte mogelijk"
            result = subprocess.run([sys.executable, str(tool), "prepare", app], env=env,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            assert result.returncode != 0, "Overschrijven bestaande pilot ten onrechte mogelijk"
        assert get("http://127.0.0.1:4173/sw.js")[0] != get("http://127.0.0.1:4174/sw.js")[0]
        print("PILOT-STAGING PASS: twee gescheiden servers, eenrichtingsupdate, geen overschrijving")
    finally:
        for process in processes:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
