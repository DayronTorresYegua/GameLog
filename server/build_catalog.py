"""Rebuild from the project root. Validate both outputs before replacing either."""
import gzip, json, unicodedata, subprocess, zipfile
from pathlib import Path
from xml.etree import ElementTree
from validate_catalog import validate, MAX_ZIP, MAX_XML, bounded_read

archive = Path('.metadata.zip')

def check_zip(path):
    if path.stat().st_size > MAX_ZIP:
        raise ValueError('ZIP de LaunchBox demasiado grande')
    with zipfile.ZipFile(path) as package:
        if package.getinfo('Metadata.xml').file_size > MAX_XML:
            raise ValueError('Metadata.xml demasiado grande')

def download_metadata():
    if archive.exists():
        check_zip(archive)
        return
    download = archive.with_suffix('.partial')
    try:
        # --max-filesize also stops unknown-length transfers on curl >= 8.4.
        with subprocess.Popen(['curl', '--fail', '--location', '--proto', '=https', '--silent', '--show-error',
                              '--max-time', '480', '--max-filesize', str(MAX_ZIP),
                              'https://gamesdb.launchbox-app.com/Metadata.zip'], stdout=subprocess.PIPE) as proc:
            try:
                with download.open('wb') as out:
                    for part in bounded_read(proc.stdout, MAX_ZIP):
                        out.write(part)
            except Exception:
                proc.kill()
                raise
            if proc.wait():
                raise ValueError('Error de descarga o ZIP superior a 192 MiB')
        check_zip(download)
        download.replace(archive)
    finally:
        download.unlink(missing_ok=True)

def elements(stream):
    parser = ElementTree.XMLPullParser(events=('start','end'))
    depth = 0
    for part in bounded_read(stream, MAX_XML):
        parser.feed(part)
        for event, elem in parser.read_events():
            if event == 'start':
                depth += 1
                if depth == 1:
                    root = elem
            else:
                if depth == 2:
                    yield elem
                    root.remove(elem)
                depth -= 1
    parser.close()

genres = dict(zip(
    'Role-Playing|Platform|Racing|Fighting|Puzzle|Horror|Stealth|Shooter|Strategy|Sports|Music|Visual Novel|Sandbox|Adventure|Action'.split('|'),
    'RPG|Plataformas|Carreras|Lucha|Puzles|Terror|Sigilo|Disparos|Estrategia|Deportes|Música|Novela visual|Sandbox|Aventura|Acción'.split('|')))
genres.update({'Pinball':'Pinball','Board Game':'Mesa','Party':'Fiesta','Quiz':'Preguntas','MMO':'MMO',
               'Education':'Educativo','Casino':'Casino',"Beat 'em Up":'Lucha','Compilation':'Recopilación'})
platforms = {'Windows':'PC', 'Sony Playstation':'PlayStation', 'Sony Playstation Vita':'PS Vita',
             'Nintendo Entertainment System':'NES','Super Nintendo Entertainment System':'SNES',
             'Nintendo 64':'Nintendo 64','Apple iOS':'iOS','Microsoft Xbox Series X/S':'Xbox Series X|S'}
def clean(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum())

def build():
    download_metadata()
    records = {}
    with zipfile.ZipFile(archive).open('Metadata.xml') as f:
        for elem in elements(f):
            if elem.tag not in ('Game', 'GameAlternateName', 'GameImage'):
                continue
            row = {e.tag:e.text or '' for e in elem}
            elem.clear()
            key = row.get('DatabaseID')
            if elem.tag == 'Game':
                p = row.get('Platform','')
                name = row.get('Name','').strip()
                if not name or not p: continue
                platform = platforms.get(p, p.replace('Sony Playstation ', 'PS').removeprefix('Sony ').removeprefix('Nintendo ').removeprefix('Microsoft '))
                g = row.get('Genres','').split('; ')
                genre = next((genres[x] for x in genres if x in g), 'Simulación' if any('Simulat' in x for x in g) else 'Otro')
                year = (row.get('ReleaseYear') or row.get('ReleaseDate','')[:4])
                pop = int(row.get('CommunityRatingCount') or 0)
                if row.get('ReleaseType') != 'Released': pop -= 50000
                records[key] = [key,name,int(year) if year.isdigit() and 1900<=int(year)<=2200 else None,genre,platform,'',[],pop,0]
            elif key in records:
                rec = records[key]
                if elem.tag == 'GameAlternateName':
                    rec[6].append(row['AlternateName'])
                elif row.get('Type') == 'Box - Front':
                    score = {'Spain':6,'North America':5,'Europe':4,'World':3,'':2}.get(row.get('Region',''),1)
                    if score > rec[8]:
                        rec[5],rec[8] = row['FileName'],score

    merged = {}
    for rec in sorted(records.values(), key=lambda r:-r[7]):
        key = clean(rec[1]) or rec[0]
        if key not in merged:
            merged[key] = rec[:8] + [[rec[4]]]
        else:
            existing = merged[key]
            # Skip unrelated ports marked as hacks and distant namesakes.
            if rec[4] not in existing[8] and rec[7] >= 0 and (
                not existing[2] or not rec[2] or abs(existing[2]-rec[2]) <= 6
            ):
                existing[8].append(rec[4])
            existing[6].extend(rec[6])
            if not existing[5]: existing[5] = rec[5]
            if existing[3]=='Otro': existing[3] = rec[3]
    for rec in merged.values():
        rec[6] = list(dict.fromkeys(rec[6]))
    output = Path('server/catalog.json.gz')
    systems = Path('src/systems.js')
    payload = json.dumps(list(merged.values()),ensure_ascii=False,separators=(',',':')).encode('utf-8')
    source = 'export const systems = ' + json.dumps(sorted({r[4] for r in records.values()})) + '\n'
    staged = {output: gzip.compress(payload, compresslevel=5, mtime=0), systems: source.encode()}
    previous = {path: path.read_bytes() if path.exists() else None for path in staged}
    try:
        for path, content in staged.items():
            path.with_suffix('.partial').write_bytes(content)
        validate(output.with_suffix('.partial'), systems.with_suffix('.partial'))
        if previous[output] and gzip.decompress(previous[output]) == payload:
            staged[output] = previous[output]
        for path, content in staged.items():
            if previous[path] != content:
                path.with_suffix('.partial').replace(path)
    except Exception:
        for path, old in previous.items():
            if old is None:
                path.unlink(missing_ok=True)
            elif not path.exists() or old != path.read_bytes():
                path.write_bytes(old)
        raise
    finally:
        for path in staged:
            path.with_suffix('.partial').unlink(missing_ok=True)

if __name__ == '__main__':
    build()
