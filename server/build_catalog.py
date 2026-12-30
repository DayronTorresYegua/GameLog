"""Run from project root with Python 3 to rebuild the local LaunchBox search index."""
import gzip, json, unicodedata, subprocess, zipfile
from pathlib import Path
from xml.etree import ElementTree

archive = Path('.metadata.zip')
if not archive.exists():
    download = archive.with_suffix('.partial')
    subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error', '--retry', '3',
                    '--max-time', '480', '--output', download,
                    'https://gamesdb.launchbox-app.com/Metadata.zip'], check=True)
    with zipfile.ZipFile(download) as package:
        package.getinfo('Metadata.xml')
    download.replace(archive)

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

records = {}
with zipfile.ZipFile(archive).open('Metadata.xml') as f:
    for event, elem in ElementTree.iterparse(f):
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
if len(merged) < 130000 or sum(bool(r[5]) for r in merged.values()) < 70000:
    raise ValueError('Catálogo incompleto. Se conserva la versión anterior.')
output = Path('server/catalog.json.gz')
temporary = output.with_suffix('.partial')
payload = json.dumps(list(merged.values()),ensure_ascii=False,separators=(',',':')).encode('utf-8')
# Avoid commits caused only by a gzip timestamp or compression differences.
if not output.exists() or gzip.decompress(output.read_bytes()) != payload:
    temporary.write_bytes(gzip.compress(payload, compresslevel=5, mtime=0))
    temporary.replace(output)
print(len(records), len(merged), sum(bool(r[5]) for r in merged.values()))
Path('src/systems.js').write_text('export const systems = ' + json.dumps(sorted({r[4] for r in records.values()})) + '\n')
