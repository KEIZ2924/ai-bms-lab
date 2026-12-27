"""Build an offline-readable web catalog and the public 7K difficulty table."""
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
from pathlib import Path
from urllib.parse import urlsplit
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
    fields = dict(re.findall(r'^#([A-Z]+)\s+([^\r\n]+)', doc, re.M))
    assert fields['PLAYER'] == '1' and fields['SUBARTIST'] == 'obj.AI発狂研究所'
    assert not re.search(r'(?im)^#(?:IF|RANDOM|LNOBJ|STOP|BPM\w\w|[0-9]{3}(?:03|08|09|[25-9]\w):)',doc)
    assert not re.search(r'(?i)(?:https?://|[a-z]:\\|@|[.][.][/\\])',doc)
    bpm = int(fields['BPM'])
    scale = dict((int(n),Fraction(v)) for n,v in re.findall(r'^#(\d{3})02:(\S+)',doc,re.M))
    events = []
    for n,channel,body in re.findall(r'^#(\d{3})(\w\w):(\S+)', doc, re.M):
        if channel not in LANES:
            continue
        assert len(body)%2 == 0
        for i in range(0, len(body), 2):
            if body[i:i+2] != '00':
                events.append((int(n), Fraction(i,len(body)), channel))
    assert len(events) == len(set(events)) > 0
    first, last = min(events)[0], max(events)[0]
    starts = [Fraction()]
    for n in range(last+1):
        starts.append(starts[-1]+scale.get(n,1)*Fraction(240,bpm))
    times = sorted(starts[n]+offset*(starts[n+1]-starts[n]) for n,offset,_ in events)
    length = times[-1] - times[0]
    bars = [0]*44
    for t in times:
        bars[min(len(bars)-1, int((t-times[0])*len(bars)/length))] += 1
    assert sum(bars) == len(events)
    count = Counter(lane for _,_,lane in events)
    assert all(count[k] for k in LANES)
    title = fields['TITLE']
    song,subtitle = re.fullmatch(r'(.+) \[([^\]]+)\]',title).groups()
    return dict(title=title, song=song, diff=subtitle, artist=fields['ARTIST'],
                charter=fields['SUBARTIST'], bpm=bpm, notes=len(events), scratch=count['16'],
                duration=round(length), histogram=bars, rank=int(fields['RANK']), total=float(fields['TOTAL']))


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
            assert re.fullmatch(r'[A-Za-z0-9_-]+\.bm[es]', fname)
            raw = (FILES/fname).read_bytes()
            assert hashlib.md5(raw).hexdigest() == item['md5']
            assert re.fullmatch('[a-f0-9]{32}',item['org_md5'])
            assert item['url'].startswith('https://')
            fields = parse(raw)
            assert all(re.fullmatch(r'st\d+(\.\d+)?',item[key]) for key in ('easy','hard'))
            level = str(Decimal(item['easy'][2:]).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
            entry = dict(level=level, title=fields['title'], artist=fields['artist'],
                         md5=item['md5'], sha256=hashlib.sha256(raw).hexdigest(),
                         org_md5=item['org_md5'], url=item['url'], url_diff=base+'downloads/'+fname,
                         name_diff='['+fields['diff']+']', mode='beat-7k',
                         comment=' / '.join(item['patterns']), note=fields['notes'],
                         judge=fields['rank'], total=fields['total'])
            public.append(entry)
            web.append(dict(**fields, **item, level=level, size=len(raw), sha256=entry['sha256']))
            record = ZipInfo(fname, (2026,1,1,0,0,0))
            record.compress_type = ZIP_DEFLATED
            record.create_system = 0
            pack.writestr(record,raw)
    for data in (web, public):
        data.sort(key=lambda x:(int(x['level']),x['title']))
    order = sorted({c['level'] for c in public}, key=int)
    header = dict(name=config['name'], symbol=symbol, tag=symbol, data_url='data.json',
                  mode='beat-7k', level_order=order)
    website = dict(**config,charts=web,zip_size=len(bundle.getvalue()))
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
