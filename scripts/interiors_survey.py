"""Build src/interiors/survey.ts from the research under docs/research/interiors.
Run via python3 scripts/interiors_survey.py. Add --report to print every venue's row and what was left out.

venues.json holds facts as their sources published them, in whatever unit and wording. This script decides which of
them count toward each metric and converts feet to metres. A fact that does not clearly measure the metric is left out
rather than guessed at, so the benchmarks rest on fewer, cleaner numbers.
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'docs' / 'research' / 'interiors'
SQFT, FT = 0.09290304, 0.3048

# metric: fact keys, wording that counts, wording that does not. The wording is the fact's unit, and its note too for shops.
METRICS = {
    'suites': (['suites'], None, r'location|main stand|south stand|bookable|premier suite|suite spaces|\d+-person'),
    'premium': (['premium_seats', 'club_seats'], None, r'per corporate box|premium reserves|member seats|vvip|in skyboxes|premium plus|open corporate box'),
    'outlets': (['concession_stands'], None, r'^mobile|per person|^kiosks$|snack bars'),
    'points': (['concession_points_of_sale'], None, r'beer taps'),
    # Counts of every fixture. Counts of water closets alone, of rooms and of one stand's block are a different measure.
    'fixtures': (['toilets'], r'fixture|toilets and urinals|toilets/urinals|^toilets$|prefabricated|liczba', r'accessible|block|rooms|per fan|urinals \+ \d+ wcs'),
    'lifts': (['elevators'], None, r'^goods|^cargo'),
    'escalators': (['escalators'], None, r'bank|qualitative'),
    'turnstiles': (['turnstiles', 'turnstiles_or_gates'], r'^count$|turnstile', r'wheelchair|block|sets'),
    'wheelchair': (['wheelchair_spaces'], r'^count$|wheelchair', r'companion|share'),
    'press': (['press_seats'], None, r'world cup|workstation|facilities'),
    'bars': (['bars'], r'^count$|^bars$|bar outlets', None),
    'restaurants': (['restaurants'], r'^count$|^restaurants$', None),
    'lounges': (['club_lounges'], None, None),
    # The club's own shop. Retail precincts and counts of outlets are left out.
    'shop': (['shop_area_m2', 'team_store_area_sqft'], r'club shop|club store|team shop|store|megastore|^square feet$', r'count|retail|commercial|precinct|planned'),
    'floor': (['gross_floor_area_m2', 'gross_floor_area_sqft'], None, None),
    'concourse': (['concourse_width_m', 'concourse_width_ft'], None, None),
    'tiers': (['levels'], r'tier|seating level', r'in the|behind|stand|suite|balcony'),
}
# Capacities the hand-checked survey did not record, read from the current figure in each venue's English Wikipedia
# infobox on 13 December 2026. Wikidata's own capacity is not used: it often keeps a historic maximum.
CAPACITY = {
    'M&T Bank Stadium': 70745, 'Arrowhead Stadium': 76416, 'Madison Square Garden': 20012, 'Michigan Stadium': 107600, 'Suncorp Stadium (Lang Park)': 52500,
    'Narendra Modi Stadium': 132000, 'Moses Mabhida Stadium': 55500, 'Mineirão': 66658, 'Jakarta International Stadium': 82000, 'Education City Stadium': 44667,
    'Al Bayt Stadium': 68895, 'Khalifa International Stadium': 45857, 'Marvel Stadium (Docklands Stadium)': 53343, 'Saitama Stadium 2002': 63700,
    'Bukit Jalil National Stadium': 87411, 'La Bombonera': 58305, "Workers' Stadium (new)": 65094, 'Mâs Monumental (Estadio Monumental)': 85018,
    'Estadio Centenario': 60235, 'Estadio Metropolitano Roberto Meléndez': 65000, 'Cairo International Stadium': 75000, 'Stade Mohammed V': 45000,
    'Maracanã': 73139, 'Arena MRV': 44892, 'Allianz Parque': 43713, 'Kingdom Arena': 30000, 'Panasonic Stadium Suita': 39694, 'Gelora Bung Karno Main Stadium': 77193,
}
# The interior facts for this venue describe the rebuilt stadium, not the reduced capacity licensed during the works.
REBUILT = {'Spotify Camp Nou': 105000}
REGIONS = ['Europe', 'North America', 'South America', 'Asia', 'Middle East', 'Oceania', 'Africa']
MIDDLE_EAST = {'Qatar', 'Saudi Arabia', 'United Arab Emirates', 'Bahrain', 'Kuwait', 'Oman', 'Iraq', 'Iran', 'Israel', 'Jordan', 'Lebanon', 'Syria', 'Yemen', 'State of Palestine'}


def number(value, area=False):
    """A plain count, or one written as '550+', '>1,100', '110.000', '3 mil' or, for a floor area, '3.1 million'. Anything else is not a number we can use."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    s = str(value).strip()
    m = re.fullmatch(r'[>~]?\s*(\d[\d,]*(?:\.\d\d)?)\+?', s)
    if m:
        return float(m.group(1).replace(',', ''))
    if re.fullmatch(r'\d{1,3}(\.\d{3})+', s):
        return float(s.replace('.', ''))
    m = re.fullmatch(r'(\d+) mil', s)
    if m:
        return float(m.group(1)) * 1000
    m = re.fullmatch(r'([\d.]+)\s*(?:million|M|m)', s)
    if m and area:
        return float(m.group(1)) * 1e6
    # Lumen Field publishes '799 toilets / 364 urinals'.
    m = re.fullmatch(r'(\d+) toilets / (\d+) urinals', s)
    return float(m.group(1)) + float(m.group(2)) if m else None


def metric_factor(unit):
    """Feet and square feet to metres. A unit is trusted over the key it was filed under."""
    if re.search(r'sq\.? ?ft|square f|ft²|^sf$', unit):
        return SQFT
    return FT if re.search(r'^(feet|ft)$', unit) else 1


def fold(name):
    s = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def names(name):
    """The name, and the other name in brackets if it has one."""
    m = re.fullmatch(r'(.*?)\s*\((.*)\)', name)
    out = [name] if not m else [m.group(1), m.group(2)]
    return [fold(n) for n in out if not re.search(r'new|under construction|^\d{4}$', n)] or [fold(out[0])]


def game(venue):
    s = (venue.get('sport') or '').lower()
    if venue['type'] == 'arena':
        return 'Indoor'
    if 'baseball' in s:
        return 'Baseball'
    if 'american football' in s or 'canadian football' in s:
        return 'American football'
    if re.search(r'cricket|afl|gaelic', s):
        return 'Oval field'
    return 'Football'


def measure(venue, left):
    row = {}
    for metric, (keys, yes, no) in METRICS.items():
        found, parts = [], 0
        for f in venue['facts']:
            if f['key'] not in keys:
                continue
            unit, n = str(f.get('unit', '')).lower(), number(f['value'], metric == 'floor')
            words = unit + ' ' + str(f.get('note', '')).lower() if metric == 'shop' else unit
            if metric == 'suites' and n is not None and re.match(r'\d+-person', unit):
                parts += n  # one venue lists its suites by size
                continue
            if n is None or (yes and not re.search(yes, words)) or (no and re.search(no, words)):
                left.append((venue['name'], metric, f['value'], f.get('unit')))
                continue
            found.append(n * metric_factor(unit))
        if parts:
            found.append(parts)
        if found:
            row[metric] = round(max(found), 1 if metric in ('concourse',) else 0)
    return row


def main():
    report = '--report' in sys.argv
    deep = json.load(open(SRC / 'venues.json'))['venues']
    wiki = json.load(open(SRC / 'wikipedia.json'))
    rows, left, borrowed = [], [], []
    for v in deep:
        caps = [number(f['value']) for f in v['facts'] if f['key'] == 'capacity' and number(f['value'])]
        capacity = REBUILT.get(v['name']) or (caps[0] if caps else CAPACITY.get(v['name']))
        if capacity is None:
            raise SystemExit('no capacity for ' + v['name'])
        if not caps:
            borrowed.append((v['name'], capacity))
        years = [number(f['value']) for f in v['facts'] if f['key'] == 'opened_year' and number(f['value'])]
        row = {'name': v['name'], 'country': v['country'], 'region': v['region'], 'building': v['type'], 'game': game(v), 'capacity': int(capacity)}
        if years:
            row['opened'] = int(years[0])
        row.update({k: (int(x) if float(x).is_integer() else x) for k, x in measure(v, left).items()})
        rows.append(row)
    rows.sort(key=lambda r: (REGIONS.index(r['region']), r['name']))

    # The wide survey: one number, the suite count in the infobox, for every venue that states it.
    known = {n for v in deep for n in names(v['name'])}
    wide = []
    for v in wiki['venues']:
        text = v['infobox'].get('executive_suites') or v['infobox'].get('suites') or ''
        m = re.match(r'\D{0,12}?(\d[\d,]*)', text)
        if not m or fold(re.sub(r'\s*\(.*\)$', '', v['title'])) in known:
            continue
        suites = int(m.group(1).replace(',', ''))
        region = 'Middle East' if v['country'] in MIDDLE_EAST else {'Insular Oceania': 'Oceania'}.get(v['continent'], v['continent'])
        if 0 < suites <= 400 and region in REGIONS:
            wide.append([v['capacity'], suites, REGIONS.index(region), v['opened'] or 0])
    wide.sort()

    metrics = list(METRICS)
    out = ['// Generated by scripts/interiors_survey.py from docs/research/interiors. Edit the research or the script, not this file.',
           f'export const regions={json.dumps(REGIONS, separators=(',', ':'))} as const'.replace('"', "'"),
           'export type Region=typeof regions[number]',
           f'export const metrics={json.dumps(metrics, separators=(',', ':'))} as const'.replace('"', "'"),
           'export type Metric=typeof metrics[number]',
           "export type Building='stadium'|'arena'|'ballpark'",
           "export type Game='Football'|'American football'|'Baseball'|'Oval field'|'Indoor'",
           '/** One venue from the hand-checked survey. A metric is absent where no source stated it cleanly. */',
           'export type Venue={name:string;country:string;region:Region;building:Building;game:Game;capacity:number;opened?:number}&Partial<Record<Metric,number>>',
           'export const venues:readonly Venue[]=[']
    for r in rows:
        out.append(' {' + ','.join(f'{k}:{json.dumps(x, ensure_ascii=False)}' for k, x in r.items()).replace('"', "'") + '},')
    out += [']',
            '/** Suite counts from Wikipedia infoboxes, for venues outside the hand-checked survey: capacity, suites, index into regions, year opened or 0. */',
            'export const infoboxes:readonly (readonly [capacity:number,suites:number,region:number,opened:number])[]=[',
            ' ' + ','.join(json.dumps(w, separators=(',', ':')) for w in wide),
            ']',
            '/** How many venues of 15,000 or more the harvest read to find those. */',
            f"export const scanned={{venues:{wiki['read']},withFacts:{len(wiki['venues'])}}}",
            '']
    text = '\n'.join(out)
    # Names such as Levi's Stadium carry an apostrophe, which the quote swap above would break.
    text = re.sub(r"name:'((?:[^',]|'(?!,country))*)',country", lambda m: 'name:' + json.dumps(m.group(1), ensure_ascii=False) + ',country', text)
    (ROOT / 'src' / 'interiors' / 'survey.ts').write_text(text)
    print(len(rows), 'venues,', len(wide), 'infobox suite counts,', len(left), 'facts left out,', len(borrowed), 'capacities from Wikipedia infoboxes')
    if report:
        for r in rows:
            print(' ', r)
        print('capacity from Wikipedia infoboxes:', borrowed)
        for x in left:
            print('  left out:', x)


main()
