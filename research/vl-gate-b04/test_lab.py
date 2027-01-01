from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from model import Lab, Blocked


class Cases(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.lab = Lab(self.root)
        self.lab.provision()

    def test_restore_and_revoke(self):
        s = self.lab
        old = s.nas.read_bytes()
        s.write('B', 0, 'op', b'fixture-1')
        current = s.nas.read_bytes()
        s.revoke('B')
        s.nas.write_bytes(old)
        s = Lab(self.root)
        with self.assertRaisesRegex(Blocked, 'denied'):
            s.read('B')
        with self.assertRaisesRegex(Blocked, 'denied'):
            s.write('B', 0, 'op', current)
        with self.assertRaisesRegex(Blocked, 'quarantine'):
            s.read('A')
        with self.assertRaisesRegex(Blocked, 'quarantine'):
            s.write('A', 1, 'other', b'fixture-2')
        with self.assertRaisesRegex(Blocked, 'wrong backup'):
            s.recover('A', old)
        s.recover('A', current)
        self.assertEqual(s.read('A'), (1, current))
        with self.assertRaisesRegex(Blocked, 'denied'):
            s.read('B')

    def test_race(self):
        barrier = Barrier(2)
        def submit(device):
            rev, _ = self.lab.read(device)
            barrier.wait(timeout=5)
            try:
                self.lab.write(device, rev, device, device.encode())
                return device
            except Blocked as error:
                return str(error)
        with ThreadPoolExecutor(2) as pool:
            outcomes = list(pool.map(submit, ['A', 'B']))
        self.assertEqual(outcomes.count('conflict'), 1)
        winner = outcomes[1 - outcomes.index('conflict')]
        self.assertIn(winner, ('A', 'B'))
        self.assertEqual(self.lab.read('A'), (1, winner.encode()))

    def test_lost_reply(self):
        args = ('A', 0, 'once', b'fixture-1')
        with self.assertRaises(TimeoutError):
            self.lab.write(*args, fault='lost reply')
        s = Lab(self.root)
        self.assertEqual(s.write(*args), 1)
        with self.assertRaisesRegex(Blocked, 'id reuse'):
            s.write('A', 0, 'once', b'different')
        self.assertEqual(s.read('A'), (1, args[-1]))

    def test_interruption(self):
        old = self.lab.nas.read_bytes()
        with self.assertRaises(InterruptedError):
            self.lab.write('A', 0, 'once', b'pending', fault='before anchor')
        s = Lab(self.root)
        with self.assertRaisesRegex(Blocked, 'quarantine'):
            s.read('A')
        s.recover('A', old)
        self.assertEqual(s.read('A'), (0, old))

    def test_offline(self):
        s = self.lab
        cached = s.read('A')
        s.nas.unlink()
        for device in ('A', 'B'):
            with self.assertRaisesRegex(Blocked, 'offline'):
                s.read(device)
        with self.assertRaisesRegex(Blocked, 'denied'):
            s.recover('new', cached[1])
        s.recover('A', cached[1])
        self.assertEqual(s.read('A'), cached)

    def test_delete_and_restore(self):
        s = self.lab
        old = s.nas.read_bytes()
        s.delete('A', 0)
        self.assertFalse(s.nas.exists())
        s.nas.write_bytes(old)
        with self.assertRaisesRegex(Blocked, 'deleted'):
            Lab(self.root).read('A')
        with self.assertRaisesRegex(Blocked, 'deleted'):
            s.recover('A', old)

    def test_missing_authority_or_anchor(self):
        s = self.lab
        for path in (s.rights, s.head):
            backup = path.read_bytes()
            path.unlink()
            with self.assertRaisesRegex(Blocked, 'unavailable'):
                s.read('A')
            with self.assertRaisesRegex(Blocked, 'unavailable'):
                s.write('A', 0, 'op', b'pending')
            path.write_bytes(backup)

    def test_negative_control_full_rollback(self):
        # Expected limitation: restoring ALL roles also restores access.
        s = self.lab
        snapshot = {p: p.read_bytes() for p in (s.rights, s.head, s.nas)}
        s.revoke('B')
        s.write('A', 0, 'op', b'fixture-1')
        for p, data in snapshot.items():
            p.write_bytes(data)
        self.assertEqual(Lab(self.root).read('B'), (0, b'fixture-0'))

    def test_rollback_of_rights_alone(self):
        s = self.lab
        old = s.rights.read_bytes()
        s.revoke('B')
        s.rights.write_bytes(old)
        for device in ('A', 'B'):
            with self.assertRaisesRegex(Blocked, 'stale rights'):
                s.read(device)

    def test_revoke_after_read_before_submit(self):
        s = self.lab
        base, _ = s.read('B')
        s.revoke('B')
        with self.assertRaisesRegex(Blocked, 'denied'):
            s.write('B', base, 'late', b'pending')
        self.assertEqual(s.read('A'), (0, b'fixture-0'))

    def test_changed_bytes_same_revision(self):
        s = self.lab
        s.nas.write_bytes(b'changed')
        with self.assertRaisesRegex(Blocked, 'quarantine'):
            s.read('A')
