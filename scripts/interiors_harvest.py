"""Harvest interior facts for large sports venues from Wikidata and English Wikipedia.
Run via python3 scripts/interiors_harvest.py <cache folder>, then scripts/interiors_survey.py.

Step 1 lists every sports venue on Wikidata with a capacity of 15,000 or more and an English article.
Step 2 downloads each article's wikitext into the cache folder, fifty at a time. Both services rate-limit; a full run takes about ten minutes.
Step 3 reads the infobox and every sentence that puts a number beside an interior feature.
Output: docs/research/interiors/wikipedia.json. Each fact keeps the sentence it came from. Text is CC BY-SA 4.0, data CC0.
"""
import json, os, re, sys, time, urllib.parse, urllib.request

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
HERE = os.path.abspath(sys.argv[1])
CACHE = os.path.join(HERE, 'wikitext')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'research', 'interiors', 'wikipedia.json')
UA = 'venue-survey-script/0.1 (research script)'
os.makedirs(CACHE, exist_ok=True)


def get(url, data=None, accept='application/json', tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, 'Accept': accept})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:  # noqa: BLE001
            print('retry', i, str(e)[:120], file=sys.stderr)
            time.sleep(75 if '429' in str(e) or 'sparql' in url else 5 * (i + 1))
    raise SystemExit('gave up on ' + url[:120])


def sparql(q):
    return get('https://query.wikidata.org/sparql?' + urllib.parse.urlencode({'query': q}), accept='application/sparql-results+json')['results']['bindings']


def venues():
    path = os.path.join(HERE, 'wikidata.json')
    if os.path.exists(path):
        return json.load(open(path))
    rows = sparql('''SELECT ?item ?article (MAX(?cap) AS ?capacity) (SAMPLE(?cl) AS ?country) (SAMPLE(?col) AS ?continent) (MIN(YEAR(?open)) AS ?opened) (MIN(YEAR(?inc)) AS ?inception) WHERE {
      ?item wdt:P1083 ?cap . FILTER(?cap >= 15000)
      ?item wdt:P31/wdt:P279* wd:Q1076486 .
      ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
      OPTIONAL { ?item wdt:P17 ?c . ?c rdfs:label ?cl FILTER(LANG(?cl)='en') OPTIONAL { ?c wdt:P30 ?co . ?co rdfs:label ?col FILTER(LANG(?col)='en') } }
      OPTIONAL { ?item wdt:P1619 ?open } OPTIONAL { ?item wdt:P571 ?inc }
    } GROUP BY ?item ?article''')
    out = []
    for r in rows:
        title = urllib.parse.unquote(r['article']['value'].rsplit('/wiki/', 1)[1]).replace('_', ' ')
        country, continent = r.get('country', {}).get('value'), r.get('continent', {}).get('value')
        year = r.get('opened', {}).get('value') or r.get('inception', {}).get('value')
        out.append({'qid': r['item']['value'].rsplit('/', 1)[1], 'title': title, 'capacity': int(float(r['capacity']['value'])),
                    'country': country, 'continent': continent, 'opened': int(year) if year else None})
    json.dump(out, open(path, 'w'))
    return out


def slug(title):
    return re.sub(r'[^A-Za-z0-9]+', '_', title)[:120] + '.txt'


def download(titles):
    need = [t for t in titles if not os.path.exists(os.path.join(CACHE, slug(t)))]
    for i in range(0, len(need), 50):
        batch = need[i:i + 50]
        data = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': '2', 'prop': 'revisions', 'rvprop': 'content',
                                       'rvslots': 'main', 'redirects': '1', 'maxlag': '5', 'titles': '|'.join(batch)}).encode()
        r = get('https://en.wikipedia.org/w/api.php', data=data)
        back = {}
        for k in ('normalized', 'redirects'):
            for m in r.get('query', {}).get(k, []):
                back[m['to']] = back.get(m['from'], m['from'])
        for p in r.get('query', {}).get('pages', []):
            if 'revisions' not in p:
                continue
            title = back.get(p['title'], p['title'])
            title = back.get(title, title)
            open(os.path.join(CACHE, slug(title)), 'w').write(p['revisions'][0]['slots']['main']['content'])
        print('fetched', min(i + 50, len(need)), 'of', len(need), file=sys.stderr)
        time.sleep(.6)


WORDS = {w: i for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split())}
NUM = r'(\d[\d,]*(?:\.\d+)?|' + '|'.join(list(WORDS)[1:]) + r')'
ADJ = r'(?:[A-Za-z\'’-]+ ){0,3}?'
FEATURES = {
    'suites': NUM + r' ' + ADJ + r'(?:suites|skyboxes|luxury boxes|executive boxes|corporate boxes|hospitality boxes|private boxes|sky boxes)\b',
    'club_seats': NUM + r' ' + ADJ + r'(?:club|premium|hospitality|business|corporate|VIP)[ -](?:seats|seating|places)\b',
    'concessions': NUM + r' ' + ADJ + r'(?:concession stands|concession points|concessions stands|points of sale|point-of-sale|food outlets|catering outlets|kiosks|concession areas|food stalls|food and beverage outlets|refreshment kiosks)\b',
    'bars': NUM + r' ' + ADJ + r'(?:bars|pubs)\b',
    'restaurants': NUM + r' ' + ADJ + r'restaurants\b',
    'restrooms': NUM + r' ' + ADJ + r'(?:restrooms|rest rooms|toilets|toilet blocks|washrooms|lavatories|bathrooms|urinals)\b',
    'elevators': NUM + r' ' + ADJ + r'(?:elevators|lifts)\b',
    'escalators': NUM + r' ' + ADJ + r'escalators\b',
    'ramps': NUM + r' ' + ADJ + r'(?:ramps|spiral ramps|pedestrian ramps)\b',
    'media': NUM + r' ' + ADJ + r'(?:press seats|media seats|press positions|commentary positions|commentary booths|broadcast booths|television studios|TV studios|camera positions|journalists|media representatives)\b',
    'wheelchair': NUM + r' ' + ADJ + r'(?:wheelchair|accessible|disabled)[ -](?:spaces|seats|positions|places|spectators)\b',
    'turnstiles': NUM + r' ' + ADJ + r'(?:turnstiles|entrances|gates|entry gates)\b',
    'shops': NUM + r' ' + ADJ + r'(?:shops|stores|merchandise stands|retail outlets|team stores)\b',
    'concourse_width': r'(?:concourses?[^.]{0,90}?' + NUM + r'[ -](?:feet|foot|ft|metres|meters|metre|meter|m)\b(?:[ -]wide)?|' + NUM + r'[ -](?:feet|foot|ft|metres|meters|metre|meter|m)[ -]wide[^.]{0,30}concourses?)',
    'area': NUM + r' (?:square feet|sq ft|square metres|square meters|m2|m²)[^.]{0,60}?(?:store|shop|megastore|club|lounge|restaurant|concourse|museum)',
}
FIELDS = ('executive_suites', 'suites', 'capacity', 'seating_capacity', 'opened', 'broke_ground', 'built', 'renovated', 'expanded',
          'construction_cost', 'architect', 'structural engineer', 'tenants', 'surface', 'dimensions', 'field_shape', 'acreage', 'record_attendance')


def plain(text):
    text = re.sub(r'<!--.*?-->', ' ', text, flags=re.S)
    text = re.sub(r'<ref[^>/]*/>', ' ', text)
    text = re.sub(r'<ref[^>]*>.*?</ref>', ' ', text, flags=re.S)
    text = re.sub(r'\{\{(?:convert|cvt)\|([^|{}]+)\|([^|{}]+)[^{}]*\}\}', r'\1 \2', text, flags=re.I)
    text = re.sub(r'\{\{(?:formatnum|nowrap|nobr)[:|]([^{}|]+)\}\}', r'\1', text, flags=re.I)
    for _ in range(4):
        text = re.sub(r'\{\{[^{}]*\}\}', ' ', text)
    text = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', ' ', text, flags=re.I)
    text = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', text)
    text = re.sub(r'\[https?://\S+ ([^\]]*)\]', r'\1', text)
    text = re.sub(r"'{2,}", '', text)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = text.replace('&nbsp;', ' ').replace(' ', ' ')
    return text


def number(s):
    s = s.lower()
    return WORDS[s] if s in WORDS else float(s.replace(',', ''))


def infobox(text):
    out = {}
    for k in FIELDS:
        m = re.search(r'^[ \t]*\|[ \t]*' + re.escape(k) + r'[ \t]*=[ \t]*(.+)$', text, flags=re.M | re.I)
        if m:
            v = re.sub(r'\s+', ' ', plain(m.group(1))).strip(' |')
            if v:
                out[k.replace(' ', '_')] = v[:400]
    return out


def facts(text):
    body = plain(re.sub(r'^\s*\|.*$', ' ', text, flags=re.M))
    out = []
    for raw in re.split(r'(?<=[.!?])\s+|\n+', body):
        s = re.sub(r'\s+', ' ', raw).strip(' *=:#')
        if len(s) < 25 or len(s) > 700:
            continue
        for key, pattern in FEATURES.items():
            for m in re.finditer(pattern, s, flags=re.I):
                n = next((g for g in m.groups() if g), None)
                if n is None:
                    continue
                try:
                    value = number(n)
                except (KeyError, ValueError):
                    continue
                out.append({'key': key, 'value': value, 'match': m.group(0)[:120], 'quote': s[:420]})
    return out


def main():
    vs = venues()
    print(len(vs), 'venues on Wikidata', file=sys.stderr)
    download([v['title'] for v in vs])
    found = 0
    for v in vs:
        path = os.path.join(CACHE, slug(v['title']))
        if not os.path.exists(path):
            v['missing'] = True
            continue
        text = open(path).read()
        v['url'] = 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(v['title'].replace(' ', '_'))
        v['infobox'] = infobox(text)
        v['facts'] = facts(text)
        v['length'] = len(text)
        found += bool(v['facts'] or v['infobox'].get('executive_suites') or v['infobox'].get('suites'))
    keep = ('executive_suites', 'suites', 'capacity', 'opened', 'renovated', 'expanded')
    rows = [{'qid': v['qid'], 'title': v['title'], 'capacity': v['capacity'], 'country': v['country'], 'continent': v['continent'], 'opened': v['opened'],
             'infobox': {k: v['infobox'][k] for k in keep if k in v['infobox']}, 'facts': v['facts']}
            for v in vs if not v.get('missing') and (v['facts'] or v['infobox'].get('executive_suites') or v['infobox'].get('suites'))]
    every = [[v['title'], v['capacity'], v['continent'], v['country'], v['opened']] for v in sorted(vs, key=lambda v: -v['capacity'])]
    text = json.dumps({'scanned': len(vs), 'read': sum(not v.get('missing') for v in vs), 'by_continent': count(v['continent'] for v in vs), 'venues': rows},
                      indent=1, ensure_ascii=False)
    # One line a venue keeps the full list readable in a diff: title, capacity, continent, country, year opened.
    text = text[:-2] + ',\n "all": [\n' + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in every) + '\n ]\n}\n'
    open(OUT, 'w').write(text)
    print('read', len(vs), 'venues;', found, 'carry at least one interior fact', file=sys.stderr)


def count(values):
    out = {}
    for v in values:
        out[v or 'Unknown'] = out.get(v or 'Unknown', 0) + 1
    return dict(sorted(out.items(), key=lambda kv: -kv[1]))


main()
