"""Build an offline-readable web catalog and the public 7K difficulty table."""
from collections import Counter
from fractions import Fraction
from pathlib import Path
from urllib.parse import quote, urlsplit
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import hashlib
import io
import json
import re
import sys

ROOT = Path(__file__).resolve().parent
FILES = ROOT / 'downloads'
LANES = ('16', '11', '12', '13', '14', '15', '18', '19')


def encode(obj):
    return (json.dumps(obj, indent=2, ensure_ascii=False) + '\n').encode()


def parse(raw):
    doc = raw.decode('cp932')
    assert doc.encode('cp932') == raw
    fields = dict(re.findall(r'^#([A-Z]+)[ \t]+([^\r\n]+)', doc, re.M))
    assert fields['PLAYER'] == '1' and fields['ARTIST'].strip()
    assert not re.search(r'(?im)^#(?:IF|RANDOM|LNOBJ|STOP|BPM\w\w|[0-9]{3}(?:08|09|[25-9]\w):)',doc)
    assert not re.search(r'(?i)(?:https?://|[a-z]:\\|@|[.][.][/\\])',doc)
    bpm = int(fields['BPM'])
    tempos = {bpm}
    scale = dict((int(n),Fraction(v)) for n,v in re.findall(r'^#(\d{3})02:(\S+)',doc,re.M))
    events = []
    for n,channel,body in re.findall(r'^#(\d{3})(\w\w):(\S+)', doc, re.M):
        if channel == '03':
            assert re.fullmatch(r'(?:[0-9A-Fa-f]{2})+', body)
            tempos.update(int(pair,16) for pair in re.findall('..',body) if pair != '00')
            continue
        if channel not in LANES:
            continue
        assert len(body)%2 == 0
        for i in range(0, len(body), 2):
            if body[i:i+2] != '00':
                events.append((int(n), Fraction(i,len(body)), channel))
    assert len(events) == len(set(events)) > 0
    assert bpm > 0 and all(factor > 0 for factor in scale.values())
    count = Counter(lane for _,_,lane in events)
    assert all(count[k] for k in LANES)
    title = ' '.join(part.strip() for part in (fields['TITLE'],fields.get('SUBTITLE','')) if part.strip())
    song,subtitle = re.fullmatch(r'(.+) \[([^\]]+)\]',title).groups()
    tempo_range = {'bpmRange': f'{min(tempos)}–{max(tempos)}'} if len(tempos)>1 else {}
    return dict(title=title, song=song, diff=subtitle, artist=fields['ARTIST'],
                subartist=fields.get('SUBARTIST',''), bpm=bpm, notes=len(events), scratch=count['16'],
                genre=fields['GENRE'], playlevel=fields['PLAYLEVEL'], difficulty=fields['DIFFICULTY'],
                rank=int(fields['RANK']), total=float(fields['TOTAL']), **tempo_range)


def generate():
    config = json.loads((ROOT/'site.json').read_text('utf8'))
    symbol = config['symbol']
    for encoding in ('shift_jis','cp932'):
        assert symbol.encode(encoding).decode(encoding) == symbol
    base = config['origin']
    assert re.fullmatch(r'https://[a-z0-9.-]+/(?:[a-z0-9._-]+/)*',base)
    assert urlsplit(base).hostname
    source = json.loads((ROOT/'catalog.json').read_text('utf8'))
    assert {f.name for f in FILES.iterdir()} == {r['file'] for r in source}
    assert len(set(r['md5'] for r in source)) == len(source) == len(set(r['file'] for r in source))
    public, web = [], []
    bundle = io.BytesIO()
    with ZipFile(bundle, 'w') as pack:
        for item in sorted(source, key=lambda x:x['file']):
            fname = item['file']
            assert Path(fname).name == fname and Path(fname).suffix.lower() in ('.bms', '.bme')
            assert not re.search(r'[\x00-\x1f<>:"/\\|?*]', fname)
            assert not (FILES/fname).is_symlink()
            link = 'downloads/' + quote(fname, safe='')
            raw = (FILES/fname).read_bytes()
            assert hashlib.md5(raw).hexdigest() == item['md5']
            assert re.fullmatch('[a-f0-9]{32}',item['org_md5'])
            assert item['url'].startswith('https://')
            fields = parse(raw)
            assert set(item) == {'level', 'file', 'md5', 'org_md5', 'url'}
            level = item['level']
            assert re.fullmatch(r'0|[1-9]\d*', level)
            entry = dict(level=level, title=fields['title'], artist=fields['artist'],
                         subartist=fields['subartist'],
                         md5=item['md5'], sha256=hashlib.sha256(raw).hexdigest(),
                         org_md5=item['org_md5'], url=item['url'], url_diff=base+link,
                         name_diff='['+fields['diff']+']', mode='beat-7k',
                         note=fields['notes'],
                         judge=fields['rank'], total=fields['total'])
            public.append(entry)
            web.append(dict(**fields, **item, link=link))
            record = ZipInfo(fname, (2026,1,1,0,0,0))
            record.compress_type = ZIP_DEFLATED
            record.create_system = 0
            pack.writestr(record,raw)
    for data in (web, public):
        data.sort(key=lambda x:(int(x['level']),x['title']))
    order = sorted({c['level'] for c in public}, key=int)
    header = dict(name=config['name'], symbol=symbol, tag=symbol, data_url='data.json',
                  mode='beat-7k', level_order=order)
    website = dict(**config,charts=web)
    return {'data.json':encode(public), 'header.json':encode(header),
            'charts.js':b'window.TABLE = '+encode(website).rstrip()+b';\n',
            'AI-BMS-Lab-7K.zip':bundle.getvalue()}


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run with assertions enabled')
    for filename,payload in generate().items():
        dest = ROOT/filename
        if '--check' in sys.argv:
            assert dest.read_bytes() == payload, f'Stale output: {filename}'
        else:
            dest.write_bytes(payload)
        print(filename,len(payload))
