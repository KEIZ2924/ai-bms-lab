"""Pack reviewed, flat audio dependencies with an unchanged 7K chart."""
from hashlib import md5, sha256
from io import BytesIO
from pathlib import PureWindowsPath
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED


def safe_filename(name, suffixes):
    path = PureWindowsPath(name)
    if (path.name != name or name.strip() != name or path.suffix.lower() not in suffixes
            or re.search(r'[\x00-\x1f<>:"/\\|?*]', name)
            or re.fullmatch(r'(?i)(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])', name.split('.')[0].rstrip())):
        raise ValueError(f'Unsafe release filename: {name!r}')
    return name


def kit_name(item):
    name = safe_filename(item['file'], ('.bms', '.bme'))
    return PureWindowsPath(name).stem + '.zip'


def download_path(item):
    if 'extra_audio' in item:
        return 'packages/' + kit_name(item)
    return 'downloads/' + item['file']


def archive_prefix(item):
    return PureWindowsPath(kit_name(item)).stem + '/' if 'extra_audio' in item else ''


def write_member(archive, name, payload):
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.compress_type = ZIP_DEFLATED
    entry.create_system = 0
    archive.writestr(entry, payload)


def manifest(item, raw):
    """Require an explicit hash for each supplemental file referenced by the chart."""
    approved = item['extra_audio']
    if not isinstance(approved, dict) or not approved:
        raise ValueError('Omit extra_audio for standalone charts')
    if md5(raw).hexdigest() != item['md5']:
        raise ValueError('The packaged chart does not match the catalog')
    kit_name(item)
    definitions = {k.upper(): v.strip().casefold() for k, v in re.findall(
        r'^#WAV([A-Z0-9]{2})[ \t]+([^\r\n]+)', raw.decode('cp932'), re.I | re.M)}
    events = re.findall(r'^#\d{3}(?:01|1[1-689]):([A-Z0-9]+)', raw.decode('cp932'), re.I | re.M)
    active = {definitions.get(k.upper()) for body in events for k in re.findall('..', body) if k != '00'}
    used = set()
    for name, digest in approved.items():
        key = safe_filename(name, ('.ogg', '.wav')).casefold()
        source = key if key in active else key[:-4] + '.wav'
        if source not in active or source in used or not re.fullmatch('[a-f0-9]{64}', digest):
            raise ValueError(f'Unexpected, duplicated or unverified sample: {name}')
        used.add(source)
    return approved


def check_audio(item, raw, audio):
    expected = manifest(item, raw)
    if not all(audio.values()) or {name: sha256(data).hexdigest() for name, data in audio.items()} != expected:
        raise ValueError('Supplemental audio does not match the approved files')


def make_kit(item, raw, audio):
    check_audio(item, raw, audio)
    result = BytesIO()
    with ZipFile(result, 'w') as kit:
        write_member(kit, item['file'], raw)
        for name in sorted(audio):
            write_member(kit, name, audio[name])
    return result.getvalue()


def read_kit(item, raw, payload):
    """Read exact members in memory. Never extract user-controlled paths."""
    expected = manifest(item, raw)
    with ZipFile(BytesIO(payload)) as kit:
        entries = kit.infolist()
        if ([entry.filename for entry in entries] != [item['file'], *sorted(expected)]
                or any(entry.orig_filename != entry.filename or entry.create_system != 0
                       or entry.is_dir() or entry.extra for entry in entries)
                or kit.comment or kit.read(item['file']) != raw):
            raise ValueError('Package members or chart contents differ from the release')
        audio = {name: kit.read(name) for name in expected}
    check_audio(item, raw, audio)
    return audio
