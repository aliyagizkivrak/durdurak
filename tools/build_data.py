"""Step 2: data.js for the page.

Usage: python3 tools/build_data.py data/base.json <rotadle net.json> <istanbul-districts.json> data.js [İBB passenger CSV ...]

base.json comes from build_stations.py. net.json gives the track drawing for the result map.
The İBB CSVs ("Raylı Sistemler İstasyon Bazlı Yolcu ve Yolculuk Sayıları", İBB Açık Veri Lisansı) are optional;
without them every station shows "—" in the passenger column.
"""
import csv, json, math, os, re, sys, unicodedata
from shapely.geometry import shape, Point
from collections import defaultdict

BASE, NET, DIST, OUT = sys.argv[1:5]
CSVS = sys.argv[5:]
NEAR_BORDER_M = 300   # İBB's district wins when the station is this close to that district (it sits on the border)
b = json.load(open(BASE))
net = json.load(open(NET))
P = net['proj']

def proj(lat, lng):
    return [round((lng - P['lon0']) * P['kx']), round((P['lat0'] - lat) * P['ky'])]

opens = {k: v['opens'] for k, v in b['lines'].items() if v.get('opens')}
stations = []
for s in b['stations']:
    ls = [dict(id=l, **({'from': opens[l]} if l in opens else {})) for l in s['lines']]
    st = dict(id=s['id'], name=s['name'], lines=ls, district=s['district'], year=s['year'],
              lat=s['lat'], lng=s['lng'], xy=proj(s['lat'], s['lng']), pax=None)
    if s['alt']:
        st['alt'] = s['alt']
    if all('from' in l for l in ls):
        st['from'] = min(l['from'] for l in ls)
    stations.append(st)

# ---------------------------------------------------------------- passengers (optional)
def key(s):
    s = s.replace('ı', 'i').replace('İ', 'i')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', s)

# İBB line name (prefix) -> our line ids; None = not in the game (or no station names)
CSV_LINES = [('TCDD TASIMACILIK', ['Marmaray']), ('TCDD SIRKECI', ['T6']), ('TCDD - GAYRETTEPE', ['M11']),
             ('TCDD - HALKALI', None), ('T3-', None), ('IETT NOSTALJIK', None), ('IETT TUNEL', ['F2']),
             ('M1-', ['M1A', 'M1B']), ('M2-', ['M2']), ('M3-', ['M3']), ('M4-', ['M4']), ('M5-', ['M5']), ('M6-', ['M6']),
             ('M7-', ['M7']), ('M8 ', ['M8']), ('M9 ', ['M9']), ('T1-', ['T1']), ('T4-', ['T4']), ('T5 ', ['T5']),
             ('F1-', ['F1']), ('F4 ', ['F4']), ('TF1-', ['TF1']), ('TF2-', ['TF2'])]
# entrance and hall suffixes: "Yenikapı Kuzey", "Sirkeci-3", "Kadıköy (Doğu)", "MAHMUTBEY M7 HOL 2", "Levent Batı konkors"
SUFFIX = re.compile(r'(\s*[-(]?\s*(batı|bati|doğu|dogu|kuzey|güney|guney|konkors|stad girişi|adliye|/|\)|\d+))+\s*$', re.I)
# irregular names, by our line id
ALIAS = {
    'Marmaray': {'fatih': 'GTÜ-Fatih', 'floryaaqua': 'Florya Akvaryum', 'mkemal': 'Mustafa Kemal', 'zeytinburnu': 'Zeytinburnu-Fişekhane'},
    'M11': {'havalimanikargoterminali': 'Kargo Terminali', 'havalimaniterminal': 'İstanbul Havalimanı', 'arnavutkoy': 'Arnavutköy Hastane'},
    'T5': {'alibeykoymetro': 'Alibeyköy', 'alibeykoy': 'Alibeyköy Merkez', 'cepotogar': 'Alibeyköy Cep Otogarı',
           'eyupdevlethastanesi': 'Eyüpsultan Devlet Hastanesi', 'eyupteleferik': 'Eyüpsultan Teleferik'},
    'T4': {'t4kiptasvenezia': 'KİPTAŞ Venezia'},
    'T1': {'aksemsettin': 'Seyitnizam-Akşemsettin', 'ataturkogrenciyurdu': 'Cevizlibağ', 'cami': 'Yavuz Selim',
           'keresteciler': 'Merter Tekstil Merkezi'},
    'M9': {'15tem': '15 Temmuz', 'halkali': 'Halkalı Caddesi'},
    'M8': {'modokokeyap': 'MODOKO'},
    'M7': {'m7fulya': 'Fulya', 'm7yildiz': 'Yıldız', 'mahmutbeym3hol': 'Mahmutbey', 'mahmutbeym7hol': 'Mahmutbey',
           'tekstilkent': 'Giyimkent-Tekstilkent', 'veyselkarani': 'Veysel Karani-Akşemsettin', 'karadenizmah': 'Karadeniz Mahallesi'},
    'M6': {'bogazici': 'Boğaziçi Üniversitesi/Hisarüstü'},
    'M4': {'esenkentcevizli': 'Esenkent', 'hastane': 'Hastane Adliye', 'hastanedogu': 'Hastane Adliye'},
    'M3': {'bakirkoyido': 'Bakırköy Sahil', 'mahmutbeym7hol': 'Mahmutbey', 'ozgurlukmeydan': 'Özgürlük Meydanı'},
    'M2': {'sisli': 'Mecidiyeköy', 'itu': 'İTÜ-Ayazağa', 'sanayimah': 'Sanayi Mahallesi'},
    'M1A': {'atakoy': 'Ataköy-Şirinevler', 'bakirkoy': 'İncirli', 'bayrampasa': 'Bayrampaşa-Maltepe', 'emniyet': 'Emniyet-Fatih',
            'havaalani': 'Atatürk Havalimanı', 'kartaltepe': 'Kocatepe', 'ulubatli': 'Topkapı Ulubatlı', 'idtm': 'DTM-İstanbul Fuar Merkezi'},
    'F2': {'beyoglu': 'Tünel'},
    'F4': {'rumelihisarustu': 'Boğaziçi Üniversitesi/Hisarüstü'},
    'TF2': {'eyup': 'Eyüpsultan Teleferik', 'pierloti': 'Piyer Loti'},
}

def csv_station(lids, raw):
    """Our station for one İBB (line, station name), or None."""
    cands = [s for s in stations if any(l['id'] in lids for l in s['lines'])]
    names = [raw, SUFFIX.sub('', raw)]
    for nm in names:
        k = key(nm)
        for lid in lids:
            for a, target in ALIAS.get(lid, {}).items():
                if k == a or (k.startswith(a) and len(a) >= 6):
                    hit = [s for s in cands if s['name'] == target]
                    if hit: return hit[0]
        exact = [s for s in cands if key(s['name']) == k or any(key(a) == k for a in s.get('alt', []))]
        if len(exact) == 1: return exact[0]
        pre = [s for s in cands if len(k) >= 4 and (key(s['name']).startswith(k) or k.startswith(key(s['name'])))]
        if len(pre) == 1: return pre[0]
        suf = [s for s in cands if len(k) >= 5 and key(s['name']).endswith(k)]
        if len(suf) == 1: return suf[0]
    return None

report = {}
if CSVS:
    def coord(v):   # the 2025 file writes 28.9335555 as "289.335.555.555.556"; both lat and lng have two integer digits here
        dg = re.sub(r'[^0-9]', '', v or '')
        return float(dg[:2] + '.' + dg[2:]) if len(dg) > 2 else None
    days = defaultdict(lambda: defaultdict(int))
    towns = defaultdict(lambda: defaultdict(int))
    for path in CSVS:
        with open(path, newline='', encoding='utf-8-sig') as f:
            sample = f.read(4096); f.seek(0)
            for r in csv.DictReader(f, delimiter=';' if sample.count(';') > sample.count(',') else ','):
                k = (r['line'].strip(), r['station_name'].strip())
                d = (r['transaction_year'], r['transaction_month'], r['transaction_day'])
                n = int(float(r['passage_cnt'] or 0))
                days[k][d] += n
                if r.get('town'):
                    towns[k][r['town'].strip()] += n
    tot = defaultdict(float)
    town_votes = defaultdict(lambda: defaultdict(float))
    unmatched, skipped = [], []
    for (line, name), per_day in days.items():
        lids = next((v for p, v in CSV_LINES if line.startswith(p)), 'unknown')
        avg = sum(per_day.values()) / len(per_day)   # mean over the days the station appears (some opened mid-year)
        if lids is None or not name:
            skipped.append((line, name, round(avg))); continue
        if lids == 'unknown':
            unmatched.append((line, name, round(avg))); continue
        st = csv_station(lids, name)
        if st is None:
            unmatched.append((line, name, round(avg))); continue
        tot[st['id']] += avg
        for t, w in towns[(line, name)].items():
            town_votes[st['id']][t] += w
    for s in stations:
        if s['id'] in tot:
            s['pax'] = round(tot[s['id']])
    report['matched_stations'] = len(tot)
    report['unmatched'] = unmatched
    report['skipped'] = skipped
    report['no_pax'] = [s['name'] + ' (' + ','.join(l['id'] for l in s['lines']) + ')' for s in stations
                        if s['pax'] is None and not all(l['id'] == 'Metrobüs' for l in s['lines'])]
    # districts: İBB's "town" (weighted by passengers) replaces ours only for stations on a district border;
    # farther off it is a data error (the 2025 file puts every T5 stop in Fatih)
    polys = {f['properties']['name']: shape(f['geometry']) for f in json.load(open(DIST))['features']}
    canon = {key(k): k for k in polys}
    report['district_from_ibb'] = []
    report['district_kept'] = []
    for s in stations:
        if s['id'] not in town_votes:
            continue
        t = max(town_votes[s['id']], key=town_votes[s['id']].get)
        if key(t) == key(s['district']) or key(t) not in canon:
            continue
        d = polys[canon[key(t)]].distance(Point(s['lng'], s['lat'])) * 111000
        if d <= NEAR_BORDER_M:
            report['district_from_ibb'].append((s['name'], s['district'] + ' -> ' + canon[key(t)], round(d)))
            s['district'] = canon[key(t)]
        else:
            report['district_kept'].append((s['name'], s['district'], 'İBB: ' + t, round(d)))

# ---------------------------------------------------------------- map drawing
geo_lines = []
for l in net['lines']:
    if l['id'] in b['lines']:
        paths = [seg for seg in l['g']] + [br[3] for br in l.get('branch', [])]
        geo_lines.append(dict(id=l['id'], w=paths))

lines = {k: dict(label=v['label'], color=v['color'], kind=v['kind']) for k, v in b['lines'].items()}
out = dict(built=net['built'], lines=lines, stations=stations, adjacency=b['adjacency'],
           geo=dict(lines=geo_lines, land=net['land']))
txt = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(OUT, 'w').write('/* generated by tools/build_data.py; do not edit */\nwindow.DURDURAK_DATA=' + txt + ';\n')
print(OUT, len(txt) // 1024, 'KB;', len(stations), 'stations')
if report:
    for k, v in report.items():
        print(k + ':', json.dumps(v, ensure_ascii=False) if not isinstance(v, list) else '')
        if isinstance(v, list):
            for x in v: print('   ', x)
