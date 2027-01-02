"""Build an offline-readable web catalog and the public 7K difficulty table."""
from collections import Counter
from datetime import date
from fractions import Fraction
from pathlib import Path
from urllib.parse import quote, urlsplit
from zipfile import ZipFile

import hashlib
import io
import json
import re
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from audio_packages import archive_prefix, download_path, kit_name, read_kit, write_member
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
    title_suffix = re.fullmatch(r'(.+) \[([^\]]+)\]', title)
    if not title_suffix:
        # Keep ordinary dashed song subtitles intact. Only split numbered series.
        title_suffix = re.fullmatch(r'(.+) -((?:24|32)[A-Za-z0-9][A-Za-z0-9_ -]*)-', title)
    genre = fields['GENRE']
    if title_suffix:
        song, subtitle = title_suffix.groups()
    else:
        genre_suffix = re.fullmatch(r'.+ -([^-].*?)-', genre)
        assert genre_suffix, f'No chart label in title or genre: {title}'
        song, subtitle = title, genre_suffix[1]
    tempo_range = {'bpmRange': f'{min(tempos)}–{max(tempos)}'} if len(tempos)>1 else {}
    return dict(title=title, song=song, diff=subtitle, artist=fields['ARTIST'],
                subartist=fields.get('SUBARTIST',''), bpm=bpm, notes=len(events), scratch=count['16'],
                genre=genre, playlevel=fields['PLAYLEVEL'], difficulty=fields['DIFFICULTY'],
                rank=int(fields['RANK']), total=float(fields['TOTAL']), **tempo_range)


def check_density(web):
    # Snapshots are generated separately from the installed PatternScope viewer.
    text = (ROOT/'density.js').read_text('utf8')
    prefix = 'window.CHART_DENSITY = '
    assert text.startswith(prefix) and text.endswith(';\n')
    result = json.loads(text[len(prefix):-2])
    colors, graphs = result['colors'], result['charts']
    assert all(re.fullmatch(r'#[a-f0-9]{6}',c) for c in colors.values())
    assert set(graphs) == {item['md5'] for item in web}, 'Regenerate density.js for the approved files'
    for item in web:
        g = graphs[item['md5']]
        bins, parts, duration = g['bins'], g['sections'], g['duration']
        assert duration > 0 and len(bins) == (duration+999999)//1000000
        assert parts[0][0] == 0 and parts[-1][0] < duration
        assert all(a[0] < b[0] for a,b in zip(parts,parts[1:]))
        assert all(family in colors and name and avg >= 0 for _,family,name,avg in parts)
        assert all(0 <= a < b <= duration for a,b in g['bursts'])
        assert 0 <= g['focus'] < duration
        assert g['speeds'][0][0] == 0 and g['speeds'][-1][1] == duration
        assert all(0 <= a < b <= duration and re.fullmatch(r'#[a-f0-9]{6}',color)
                   and (offset is None or -3 <= offset <= 3) for a,b,color,offset in g['speeds'])
        assert all(isinstance(x,int) and x >= 0 for row in bins for x in row)
        assert all(index < len(parts) for k,s,index in bins)
        assert sum(k+s for k,s,index in bins) == item['notes']
        assert sum(s for k,s,index in bins) == item['scratch']


def release_date(value):
    """Validate the exact date format displayed by the website."""
    if not isinstance(value, str) or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', value):
        raise ValueError(f'Expected a date in YYYY-MM-DD format, got {value!r}')
    return date.fromisoformat(value)


def generate():
    config = json.loads((ROOT/'site.json').read_text('utf8'))
    table_date = release_date(config['updated'])
    symbol = config['symbol']
    for encoding in ('shift_jis','cp932'):
        for label in (config['name'],symbol):
            assert label.encode(encoding).decode(encoding) == label
    base = config['origin']
    assert re.fullmatch(r'https://[a-z0-9.-]+/(?:[a-z0-9._-]+/)*',base)
    assert urlsplit(base).hostname
    source = json.loads((ROOT/'catalog.json').read_text('utf8'))
    assert {f.name for f in FILES.iterdir()} == {r['file'] for r in source}
    assert len(set(r['md5'] for r in source)) == len(source) == len(set(r['file'] for r in source))
    packages = ROOT / 'packages'
    expected = [kit_name(r) for r in source if 'extra_audio' in r]
    assert len(expected) == len({name.casefold() for name in expected})
    assert not packages.is_symlink() and packages.resolve().parent == ROOT
    actual = {p.name for p in packages.iterdir()} if packages.exists() else set()
    assert actual == set(expected), 'Missing or stale audio packages'
    assert not ({archive_prefix(r)[:-1].casefold() for r in source} & {r['file'].casefold() for r in source})
    public, web = [], []
    bundle = io.BytesIO()
    with ZipFile(bundle, 'w') as pack:
        for item in sorted(source, key=lambda x:x['file']):
            fname = item['file']
            assert Path(fname).name == fname and Path(fname).suffix.lower() in ('.bms', '.bme')
            assert not re.search(r'[\x00-\x1f<>:"/\\|?*]', fname)
            assert not (FILES/fname).is_symlink()
            link = quote(download_path(item), safe='/')
            raw = (FILES/fname).read_bytes()
            assert hashlib.md5(raw).hexdigest() == item['md5']
            assert re.fullmatch('[a-f0-9]{32}',item['org_md5'])
            assert item['url'].startswith('https://')
            fields = parse(raw)
            metadata = {key: value for key, value in item.items() if key != 'extra_audio'}
            assert set(metadata) == {'level', 'file', 'updated', 'md5', 'org_md5', 'url'}
            if release_date(item['updated']) > table_date:
                raise ValueError(f'Chart date exceeds the table date for {fname}')
            prefix = archive_prefix(item)
            audio = {}
            if prefix:
                path = packages / kit_name(item)
                assert not path.is_symlink() and path.is_file()
                audio = read_kit(item, raw, path.read_bytes())
                metadata['download'] = path.name
            level = item['level']
            assert re.fullmatch(r'0|[1-9]\d*', level)
            marker = (fields['title'][len(fields['song']) + 1:] if fields['title'] != fields['song']
                      else f"-{fields['diff']}-")
            entry = dict(level=level, title=fields['title'], artist=fields['artist'],
                         subartist=fields['subartist'], genre=fields['genre'],
                         md5=item['md5'], sha256=hashlib.sha256(raw).hexdigest(),
                         org_md5=item['org_md5'], url=item['url'], url_diff=base+link,
                         name_diff=marker, mode='beat-7k',
                         note=fields['notes'],
                         judge=fields['rank'], total=fields['total'])
            public.append(entry)
            web.append(dict(**fields, **metadata, link=link))
            write_member(pack, prefix + fname, raw)
            for name in sorted(audio):
                write_member(pack, prefix + name, audio[name])
    for data in (web, public):
        data.sort(key=lambda x:(int(x['level']),x['title']))
    order = sorted({c['level'] for c in public}, key=int)
    header = dict(name=config['name'], symbol=symbol, tag=symbol, data_url='data.json',
                  mode='beat-7k', level_order=order)
    website = dict(**config,charts=web)
    if '--check' in sys.argv:
        check_density(web)
        markup=(ROOT/'index.html').read_text('utf8')
        assert f'<h1 lang="ja">{config["name"]}</h1>' in markup
        assert f'<title lang="ja">{config["name"]} · {symbol} 7K Difficulty Table</title>' in markup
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
