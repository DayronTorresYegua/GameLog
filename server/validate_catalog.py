"""Independent, standard-library-only verification for the privileged publish job."""
import gzip
import json
import re
import sys
from pathlib import Path

MAX_ZIP = 192 * 1024**2
MAX_XML = 900 * 1024**2
MAX_INDEX = 48 * 1024**2


def bounded_read(stream, limit):
    while chunk := stream.read(min(1024**2, limit + 1)):
        limit -= len(chunk)
        if limit < 0:
            raise ValueError('Se superó el límite de bytes del catálogo')
        yield chunk


def load_index(path):
    if path.is_symlink() or path.stat().st_size > 12 * 1024**2:
        raise ValueError('Índice comprimido no válido')
    with gzip.open(path) as stream:
        return json.loads(b''.join(bounded_read(stream, MAX_INDEX)))


def validate(index, systems, compare=False):
    if systems.is_symlink() or systems.stat().st_size > 32768:
        raise ValueError('Archivo de plataformas no válido')
    source = systems.read_text(encoding='utf-8')
    prefix = 'export const systems = '
    names = json.loads(source.removeprefix(prefix))
    if (not isinstance(names, list) or not 1 <= len(names) <= 512 or names != sorted(set(names))
            or any(not isinstance(n, str) or not n.strip() or len(n) > 128 for n in names)
            or source != prefix + json.dumps(names) + '\n'):
        raise ValueError('Plataformas no válidas')
    platforms = set(names)
    rows = load_index(index)
    if not isinstance(rows, list) or not 130000 <= len(rows) <= 220000:
        raise ValueError('Cantidad de títulos fuera de rango')
    ids = set()
    covers = 0
    for row in rows:
        key, title, year, genre, platform, image, aliases, popularity, ports = row
        if not (re.fullmatch(r'[0-9]{1,12}', key) and key not in ids and isinstance(title, str)
                and title.strip() and len(title.encode('utf-16-le')) <= 400
                and (year is None or type(year) is int and 1900 <= year <= 2200)
                and isinstance(genre, str) and 0 < len(genre) <= 64 and platform in platforms
                and isinstance(ports, list) and 1 <= len(ports) <= 256 and platform in ports
                and all(p in platforms for p in ports) and type(popularity) is int
                and isinstance(aliases, list) and len(aliases) <= 512
                and all(isinstance(a, str) and len(a) <= 1024 for a in aliases)
                and (image == '' or re.fullmatch(r'(?:r2_)?[a-f0-9-]{1,128}\.(?:jpe?g|png)', image, re.I))):
            raise ValueError('Ficha de catálogo no válida')
        ids.add(key)
        covers += bool(image)
    if covers < 70000:
        raise ValueError('Faltan portadas')
    if compare:
        old = load_index(Path('server/catalog.json.gz'))
        old_names = json.loads(Path('src/systems.js').read_text().removeprefix(prefix))
        old_covers = sum(bool(row[5]) for row in old)
        by_id = {row[0]:row for row in old}
        changes = sum(by_id.get(row[0]) != row for row in rows) + len(by_id.keys() - ids)
        if (changes > len(old) * .10 or abs(covers - old_covers) > old_covers * .10
                or len(platforms.symmetric_difference(old_names)) > 5):
            raise ValueError('Cambio atípico. Revisar el artefacto y publicar mediante revisión manual.')
    print(len(rows), 'juegos,', covers, 'portadas,', len(names), 'plataformas')


if __name__ == '__main__':
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.')
    if len(sys.argv) > 1 and {p.relative_to(root).as_posix() for p in root.rglob('*') if not p.is_dir()} != {
            'server/catalog.json.gz', 'src/systems.js'}:
        raise ValueError('Archivos inesperados en el artefacto')
    validate(root / 'server/catalog.json.gz', root / 'src/systems.js', len(sys.argv) > 1)
