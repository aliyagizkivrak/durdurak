"""Step 1: stations, coordinates, districts and district adjacency.

Usage: python3 tools/build_stations.py <rotadle net.json> <istanbul-districts.json> data/base.json
Inputs are read as data only. Districts: ozanyerli/istanbul-districts-geojson (39 İstanbul districts);
the five Marmaray stations in Kocaeli get their district from KOCAELI below.
"""
import json, math, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from years import year
from shapely.geometry import shape, Point
from shapely.ops import unary_union

NET, DIST, OUT = sys.argv[1:4]
d = json.load(open(NET))
lines, nodes = d['lines'], d['nodes']
LAT0, LON0 = d['proj']['lat0'], d['proj']['lon0']
KX, KY = d['proj']['kx'], d['proj']['ky']

KIND = {'metro': 'metro', 'tram': 'tramvay', 'funicular': 'füniküler', 'cable': 'teleferik', 'marmaray': 'marmaray', 'metrobus': 'metrobüs'}
LABEL = {'M1A': 'M1A', 'M1B': 'M1B', 'Marmaray': 'MAR', 'Metrobüs': 'MB'}

# Different names inside one Rotadle complex are separate stations, except these spellings of the same stop.
SAME = {'Bakırköy-İncirli': 'İncirli', 'Şirinevler': 'Ataköy-Şirinevler', 'Şişli-Mecidiyeköy': 'Mecidiyeköy',
        'Kayaşehir Merkez': 'Kayaşehir', 'Rumeli Hisarüstü': 'Boğaziçi Üniversitesi/Hisarüstü', 'Alibeyköy Metro': 'Alibeyköy',
        'Olimpiyatköy': 'Olimpiyat', 'Eyüp': 'Eyüpsultan Teleferik'}
MERGE_M = 600   # same name within this distance -> one station

def clean(n):
    n = re.sub(r'\s+-\s+', '-', n.strip())
    return SAME.get(n, n)

def slug(s):
    s = s.replace('ı', 'i').replace('İ', 'i')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

stops = []   # (name, line id, x, y, raw name)
for n in nodes:
    l = lines[n[3]]
    if l['kind'] == 'ferry' or l.get('closed'):
        continue
    stops.append((clean(n[0]), l['id'], n[1], n[2], n[0]))

# T4 Sultançiftliği is missing from the OSM-derived network; its position is the centroid of IBB's station polygon.
EXTRA = [('Sultançiftliği', 'T4', 41.10618, 28.86061)]
for nm, li, la, lo in EXTRA:
    stops.append((nm, li, (lo - LON0) * KX, (LAT0 - la) * KY, nm))

# cluster: same cleaned name and within MERGE_M (single linkage)
groups = []
for s in stops:
    hit = [g for g in groups if g[0][0] == s[0] and any(math.hypot(s[2] - t[2], s[3] - t[3]) * 10 <= MERGE_M for t in g)]
    if hit:
        g = hit[0]
        for h in hit[1:]:
            g.extend(h); groups.remove(h)
        g.append(s)
    else:
        groups.append([s])

polys = {f['properties']['name']: shape(f['geometry']) for f in json.load(open(DIST))['features']}
KOCAELI = {'Gebze': 'Gebze', 'Darıca': 'Darıca', 'Osmangazi': 'Darıca', 'GTÜ-Fatih': 'Gebze', 'Çayırova': 'Çayırova'}

def district(name, lat, lng):
    if name in KOCAELI:
        return KOCAELI[name]
    p = Point(lng, lat)
    for k, poly in polys.items():
        if poly.contains(p):
            return k
    best = min(polys, key=lambda k: polys[k].distance(p))   # a coastal stop just outside the drawn shore
    return best

alts = {}
for c in d['complexes']:
    for a in c['alt']:
        alts.setdefault(clean(c['n']), set()).add(a)

stations = []
names = {}
for g in groups:   # same letters (ignoring accents, spaces, dashes) -> the player must pick one
    names.setdefault(slug(g[0][0]).replace('-', ''), []).append(g)
for key, gs in names.items():
    for g in gs:
        name = g[0][0]
        ls = sorted({s[1] for s in g}, key=lambda i: [l['id'] for l in lines].index(i))
        x = sum(s[2] for s in g) / len(g); y = sum(s[3] for s in g) / len(g)
        lat, lng = LAT0 - y / KY, LON0 + x / KX
        sid = slug(name) + ('' if len(gs) == 1 else '-' + slug(ls[0]))
        alt = sorted(({s[4] for s in g} | alts.get(name, set())) - {name})
        alt = [a for a in alt if clean(a) == name or a in SAME]  # spellings of this stop only
        kinds = []
        for i in ls:
            k = KIND[next(l['kind'] for l in lines if l['id'] == i)]
            if k not in kinds: kinds.append(k)
        yrs = {s[1]: year(s[1], s[0]) for s in g}
        stations.append(dict(id=sid, name=name, alt=alt, lines=ls, kinds=kinds, lat=round(lat, 5), lng=round(lng, 5),
                             district=district(name, lat, lng), year=min(yrs.values()), years=yrs, dup=len(gs) > 1))
stations.sort(key=lambda s: s['id'])
assert len({s["id"] for s in stations}) == len(stations)

# district adjacency (İstanbul from shapes; Kocaeli by hand)
adj = {k: set() for k in list(polys) + ['Gebze', 'Darıca', 'Çayırova']}
ks = list(polys)
for i, a in enumerate(ks):
    for b in ks[i + 1:]:
        if polys[a].buffer(0.0008).intersects(polys[b].buffer(0.0008)):
            # require a shared border, not a touch across water: overlap length
            inter = polys[a].buffer(0.0008).intersection(polys[b].buffer(0.0008))
            if inter.area > 2e-7:
                adj[a].add(b); adj[b].add(a)
for a, b in [('Tuzla', 'Çayırova'), ('Tuzla', 'Gebze'), ('Çayırova', 'Gebze'), ('Çayırova', 'Darıca'), ('Darıca', 'Gebze')]:
    adj[a].add(b); adj[b].add(a)

line_info = {l['id']: dict(label=LABEL.get(l['id'], l['label']), color=l['color'], kind=KIND[l['kind']], opens=l.get('opens'))
             for l in lines if l['kind'] != 'ferry' and not l.get('closed')}
json.dump(dict(lines=line_info, stations=stations, adjacency={k: sorted(v) for k, v in adj.items()}),
          open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(stations), 'stations;', sum(s['dup'] for s in stations), 'share a name')
