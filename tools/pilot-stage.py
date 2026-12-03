#!/usr/bin/env python3
"""Read-only pilot staging, no dependency installation or production deployment."""
import argparse
import hashlib
import http.server
import json
import mimetypes
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

PINS = {
    "template": ("PWA-Template", 4173, {
        "baseline": ("4ff0a30b7b7e5d8cb52440a5a7d38113a850dfb6", "4a97b17c37e99d2e04121c93479a5a837f21ca38", "1.6.0", "1.4.0"),
        "candidate": ("a274fee5985642b944708761f21dc1fa78557220", "74861cd52d2a8891d0f7828c951f39a5d8ab4e4e", "1.6.1", "1.6.0"),
    }),
    "vaste-lasten": ("vaste-lasten", 4174, {
        "baseline": ("6f4c0b229162afa47cad2f72167301d5edf96b5f", "d7df7c4b7d5ae82afbe85df286c9d4715fd6b42f", "3.10.1", "1.4.0"),
        "candidate": ("f0d69da7355372a0357afaa53d801d4956b022b0", "9c4bf74a8a9010487f9ad4ef7f5d1c3acfaca8a4", "3.10.2", "1.6.0"),
    }),
}
CORE = {
    "1.4.0": ("208062143441b96c2587dfef311ea0843618b87c", "b0a2587e2c21d6a5993f5bb169e33808039d6e3de0a1a9301ec21b2a275c9978"),
    "1.6.0": ("3cddf39ff1e145e9b6134449ab55f199d6a1c259", "5205b2f36bb260bb325ce8b7cbef102f75970954fccb4fea7c1c850a859fc7f8"),
}
ROOT = Path.home() / "pwa-pilot-2026-12-03"
TOP = {"index.html", "sw.js", "manifest.webmanifest", "core-manifest.json",
       "pwa-core.lock.json", "version.json", "icon-192.png", "icon-512.png",
       "icon-maskable-512.png", "apple-touch-icon.png"}

def allowed(path):
    if not re.fullmatch(r"[a-zA-Z0-9._/-]+", path):
        return False
    if any(not p or p.startswith(".") for p in path.split("/")):
        return False
    return path in TOP or (
        path.split("/")[0] in {"js", "css", "icons"} and
        Path(path).suffix in {".js", ".css", ".png", ".svg", ".ico", ".LICENSE"}
    )

def digest(data):
    return hashlib.sha256(data).hexdigest()

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def git(where, *args):
    return subprocess.check_output(["git", "-C", str(where), *args],
                                   stderr=subprocess.DEVNULL,
                                   env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})

def verify(files, pin):
    sha, tree, version, core = pin
    require({"index.html", "sw.js", "manifest.webmanifest", "core-manifest.json",
             "pwa-core.lock.json"}.issubset(files), "Runtimebestanden ontbreken")
    manifest = json.loads(files["core-manifest.json"])
    lock = json.loads(files["pwa-core.lock.json"])
    commit, checksum = CORE[core]
    require(lock["repository"] == "Gertjun/PWA-Core" and lock["version"] == core
            and lock["commit"] == commit and lock["manifestSha256"] == checksum
            and digest(files["core-manifest.json"]) == checksum
            and manifest["coreVersion"] == core, "Core-pin wijkt af")
    require(len(manifest["allowlist"]) == 21, "Onverwachte Core-allowlist")
    for path in manifest["allowlist"]:
        require(path in files and digest(files[path]) == manifest["checksums"][path],
                "Core-bestand wijkt af: " + path)
    sw = files["sw.js"].decode()
    require(version in sw, "App/cacheversie wijkt af")
    if "version.json" in files:
        require(version in files["version.json"].decode(), "version.json wijkt af")
    match = re.search(r"const\s+PRECACHE\s*=\s*\[(.*?)\]", sw, re.S)
    require(match is not None, "Geen herkenbare precache")
    for path in re.findall(r"""['"]\./([^'"]+)['"]""", match.group(1)):
        require(path in files, "Precachebestand ontbreekt: " + path)
    return files

def fetch_source(repository, pin):
    sha, tree, _, _ = pin
    with tempfile.TemporaryDirectory(prefix="pilot-git-") as tmp:
        git(tmp, "init", "--bare", "--quiet")
        git(tmp, "fetch", "--quiet", "--no-tags", "--depth=1",
            "https://github.com/Gertjun/" + repository + ".git", sha)
        require(git(tmp, "rev-parse", "FETCH_HEAD").decode().strip() == sha,
                "Andere commit opgehaald")
        require(git(tmp, "rev-parse", sha + "^{tree}").decode().strip() == tree,
                "Andere tree opgehaald")
        files = {}
        for record in git(tmp, "ls-tree", "-r", "-z", sha).split(b"\0"):
            if not record:
                continue
            meta, name = record.split(b"\t", 1)
            path = name.decode()
            if not allowed(path):
                continue
            mode, kind, oid = meta.decode().split()
            require(mode in {"100644", "100755"} and kind == "blob",
                    "Geen regulier runtimebestand: " + path)
            data = git(tmp, "cat-file", "blob", oid)
            require(hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest() == oid,
                    "Git-blobcontrole mislukt")
            files[path] = data
    return verify(files, pin)

def prepare(app):
    repository, _, pins = PINS[app]
    target = ROOT / app
    require(not target.exists(), "Bestaande pilotset niet overschrijven: " + str(target))
    ROOT.mkdir(mode=0o700, exist_ok=True)
    require(not ROOT.is_symlink(), "Pilotroot mag geen symlink zijn")
    # Pas na alle vier bron-/pincontroles voor deze app de set beschikbaar maken.
    with tempfile.TemporaryDirectory(dir=ROOT, prefix="prepare-") as tmp:
        staging = Path(tmp) / app
        staging.mkdir()
        for phase, pin in pins.items():
            files = fetch_source(repository, pin)
            folder = staging / phase
            folder.mkdir()
            for name, data in files.items():
                dest = folder / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
            (staging / (phase + ".json")).write_text(json.dumps({
                "commit": pin[0], "tree": pin[1],
                "files": {p: digest(data) for p, data in sorted(files.items())}
            }, indent=2))
            print(app, phase, pin[0], len(files), "bestanden geverifieerd", flush=True)
        (staging / "active").write_text("baseline")
        staging.rename(target)

def load_set(app, phase):
    folder = ROOT / app
    pin = PINS[app][2][phase]
    meta = json.loads((folder / (phase + ".json")).read_text())
    require(meta["commit"] == pin[0] and meta["tree"] == pin[1], "Metadata wijkt af")
    files = {}
    for path, checksum in meta["files"].items():
        require(allowed(path), "Ongeoorloofd pad")
        file = folder / phase / path
        require(file.is_file() and not file.is_symlink() and file.resolve().is_relative_to((folder / phase).resolve()),
                "Onveilig bestandspad")
        files[path] = file.read_bytes()
        require(digest(files[path]) == checksum, "Gewijzigd runtimebestand: " + path)
    return verify(files, pin)

def request_path(url):
    path = unquote(urlsplit(url).path)
    if path == "/":
        return "index.html"
    path = path[1:] if path.startswith("/") else ""
    return path if allowed(path) else None

def handler_for(app, sets):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass  # Geen URL-, cookie-, token- of requestlogs.
        def do_GET(self):
            self.send_file(True)
        def do_HEAD(self):
            self.send_file(False)
        def send_file(self, body):
            path = request_path(self.path)
            phase = (ROOT / app / "active").read_text().strip()
            files = sets.get(phase, {})
            if path not in files:
                self.send_error(404)
                return
            data = files[path]
            content_type = "text/javascript" if path.endswith(".js") else (
                "application/manifest+json" if path.endswith(".webmanifest") else
                mimetypes.guess_type(path)[0] or "application/octet-stream")
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if body:
                self.wfile.write(data)
    return Handler

def serve(app):
    sets = {phase: load_set(app, phase) for phase in ("baseline", "candidate")}
    port = PINS[app][1]
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler_for(app, sets)) as server:
        print("Alle bytes geverifieerd; alleen vaste runtimebestanden beschikbaar.")
        print("Houd de Codespaces-poort PRIVATE. http://127.0.0.1:" + str(port), flush=True)
        server.serve_forever()

def activate(app):
    folder = ROOT / app
    require((folder / "active").read_text().strip() == "baseline",
            "Alleen baseline naar kandidaat toegestaan; geen downgrade")
    load_set(app, "candidate")
    with tempfile.NamedTemporaryFile(mode="w", dir=folder, delete=False) as f:
        f.write("candidate")
        name = f.name
    os.replace(name, folder / "active")
    print(app, "kandidaat actief op dezelfde origin:", PINS[app][2]["candidate"][0])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["prepare", "serve", "activate", "status"])
    parser.add_argument("app", choices=PINS)
    a = parser.parse_args()
    if a.command == "status":
        phase = (ROOT / a.app / "active").read_text().strip()
        print(a.app, phase, PINS[a.app][2][phase], "poort", PINS[a.app][1])
    else:
        {"prepare": prepare, "serve": serve, "activate": activate}[a.command](a.app)

if __name__ == "__main__":
    main()
