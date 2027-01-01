"""Synthetic, single-process laboratory. No NAS client or production API."""
from hashlib import sha256
import json
from threading import RLock


class Blocked(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise Blocked(reason)


def replace(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(data)
    tmp.replace(path)


def load(path):
    try:
        return json.loads(path.read_bytes())
    except (OSError, ValueError):
        raise Blocked("unavailable") from None


def save(path, record):
    replace(path, json.dumps(record, sort_keys=True).encode())


def digest(data):
    return sha256(data).hexdigest()


class Lab:
    def __init__(self, root):
        self.nas = root / 'nas' / 'object'
        self.rights = root / 'authority' / 'allowed'
        self.head = root / 'anchor' / 'head'
        self.lock = RLock()

    def provision(self):
        for path in (self.nas, self.rights, self.head):
            path.parent.mkdir()
        save(self.rights, ['A', 'B'])
        replace(self.nas, b'fixture-0')
        save(self.head, dict(rev=0, sha=digest(b'fixture-0'), receipts={},
                             rights=digest(self.rights.read_bytes())))

    def revoke(self, device):
        with self.lock:
            head = self.authorize(device)
            save(self.rights, [x for x in load(self.rights) if x != device])
            head['rights'] = digest(self.rights.read_bytes())
            save(self.head, head)

    def authorize(self, device):
        allowed = load(self.rights)
        require(type(allowed) is list and device in ('A', 'B') and device in allowed, 'denied')
        head = load(self.head)
        require(head.get('sha') is not None, 'deleted')
        require(head.get('rights') == digest(self.rights.read_bytes()), 'stale rights')
        return head

    def read(self, device):
        with self.lock:
            head = self.authorize(device)
            try:
                data = self.nas.read_bytes()
            except OSError:
                raise Blocked('offline') from None
            require(digest(data) == head['sha'], 'quarantine')
            require(head.get('rights') == digest(self.rights.read_bytes()), 'stale rights')
        return head['rev'], data

    def write(self, device, base, op, data, fault=None):
        with self.lock:
            head = self.authorize(device)
            rev, _ = self.read(device)
            fingerprint = [device, base, digest(data)]
            old = head['receipts'].get(op)
            if old is not None:
                require(old['request'] == fingerprint, 'id reuse')
                return old['revision']
            require(rev == base, 'conflict')
            replace(self.nas, data)
            if fault == 'before anchor':
                raise InterruptedError()
            head['receipts'][op] = dict(request=fingerprint, revision=rev + 1)
            head.update(rev=rev + 1, sha=digest(data))
            save(self.head, head)
            if fault == 'lost reply':
                raise TimeoutError()
            return rev + 1

    def recover(self, device, copy):
        with self.lock:
            head = self.authorize(device)
            require(digest(copy) == head['sha'], 'wrong backup')
            replace(self.nas, copy)

    def delete(self, device, base):
        with self.lock:
            rev, _ = self.read(device)
            require(rev == base, 'conflict')
            save(self.head, dict(rev=rev + 1, sha=None, receipts={}))
            self.nas.unlink()
