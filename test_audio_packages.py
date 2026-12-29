"""Test downloads with byte sentinels. No actual music files are required."""
from hashlib import md5, sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build
from audio_packages import make_kit, kit_name, read_kit, write_member


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.raw = (
            b'#PLAYER 1\r\n#ARTIST Test\r\n#TITLE Fixture [A]\r\n#GENRE Test\r\n'
            b'#BPM 125\r\n#PLAYLEVEL 9\r\n#DIFFICULTY 5\r\n#RANK 3\r\n#TOTAL 200\r\n'
            b'#WAV01 base.wav\r\n#WAV02 extra.wav\r\n#WAV03 extra.wav\r\n'
            b'#WAV04 unused.wav\r\n#00101:03\r\n#00216:02\r\n' +
            b''.join(f'#001{k}:01\r\n'.encode() for k in (11, 12, 13, 14, 15, 18, 19)))
        self.audio = {'Extra.ogg': b'fixture sample bytes'}
        self.item = dict(file='Study [A].bms', md5=md5(self.raw).hexdigest(),
                         level='9', url='https://example.org/', org_md5='0' * 32,
                         extra_audio={'Extra.ogg': sha256(self.audio['Extra.ogg']).hexdigest()})

    def test_reject_unsafe_unused_missing_or_changed_members(self):
        item, raw = self.item, self.raw
        for name in ('../extra.ogg', 'D:extra.ogg', 'EXTRA/extra.ogg', 'NUL.ogg', 'extra.zip',
                     'extra.ogg ', 'unused.ogg', 'other.wav', 'EXTRA.OGG', 'extra.wav'):
            values = dict(self.audio)
            values[name] = b'other'
            manifest = {n: sha256(v).hexdigest() for n, v in values.items()}
            with self.subTest(name=name), self.assertRaises(ValueError):
                make_kit(dict(item, extra_audio=manifest), raw, values)
        for bad in ({}, {'Extra.ogg': b'changed'}, {'Extra.ogg': b''}):
            with self.assertRaises(ValueError):
                make_kit(item, raw, bad)
        with self.assertRaises(ValueError):
            make_kit(dict(item, extra_audio={}), raw, {})
        for altered, added in [(raw + b'x', {}), (raw, {'base.ogg': b'x'}), (raw, {'../evil': b'x'}),
                               (raw, {'Extra.ogg': b'changed'})]:
            stream = BytesIO()
            with ZipFile(stream, 'w') as archive:
                write_member(archive, item['file'], altered)
                for name, value in {**self.audio, **added}.items():
                    write_member(archive, name, value)
            with self.assertRaises(ValueError):
                read_kit(item, raw, stream.getvalue())

    def test_standalone_and_two_charts_with_conflicting_sound_names(self):
        with TemporaryDirectory(dir=HERE.parent) as tmp:
            root = Path(tmp)
            (root/'site.json').write_bytes((HERE/'site.json').read_bytes())
            for folder in ('packages', 'downloads'):
                (root/folder).mkdir()
            catalog = []
            for i in range(3):
                raw = self.raw.replace(b'[A]', f'[{i}]'.encode())
                item = dict(self.item, updated=f'2026-12-2{i}', file=f'Study [{i}].bms', md5=md5(raw).hexdigest())
                (root/'downloads'/item['file']).write_bytes(raw)
                if i:
                    sound = {'Extra.ogg': bytes([i])}
                    item['extra_audio'] = {'Extra.ogg': sha256(bytes([i])).hexdigest()}
                    kit = make_kit(item, raw, sound)
                    self.assertEqual(read_kit(item, raw, kit), sound)
                    (root/'packages'/kit_name(item)).write_bytes(kit)
                else:
                    del item['extra_audio']
                catalog.append(item)
            (root/'catalog.json').write_text(json.dumps(catalog), encoding='utf8')
            with patch.object(build, 'ROOT', root), patch.object(build, 'FILES', root/'downloads'):
                result = build.generate()
                self.assertEqual(result, build.generate())
                (root/'packages'/'unlisted.zip').write_bytes(b'not approved')
                with self.assertRaises(AssertionError):
                    build.generate()
            rows = json.loads(result['data.json'])
            web = json.loads(result['charts.js'].split(b' = ', 1)[1].rstrip(b';\n'))['charts']
            with ZipFile(BytesIO(result['AI-BMS-Lab-7K.zip'])) as all_files:
                self.assertEqual(len(all_files.namelist()), 5)
                for i, (item, row, view) in enumerate(zip(catalog, rows, web)):
                    self.assertEqual(view['updated'], item['updated'])
                    self.assertNotIn('updated', row)
                    prefix = f'Study [{i}]/' if i else ''
                    raw = all_files.read(prefix + item['file'])
                    self.assertEqual(md5(raw).hexdigest(), row['md5'])
                    self.assertEqual(sha256(raw).hexdigest(), row['sha256'])
                    self.assertNotIn('extra_audio', view)
                    if i:
                        self.assertEqual(all_files.read(prefix+'Extra.ogg'), bytes([i]))
                        self.assertEqual(view['download'], kit_name(item))
                        self.assertTrue(row['url_diff'].endswith(f'/packages/Study%20%5B{i}%5D.zip'))
                    else:
                        self.assertNotIn('download', view)
                        self.assertTrue(row['url_diff'].endswith('/downloads/Study%20%5B0%5D.bms'))


if __name__ == '__main__':
    unittest.main()
