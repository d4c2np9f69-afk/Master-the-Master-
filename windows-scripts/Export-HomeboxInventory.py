# Export-HomeboxInventory.py - added 2026-12-14 for OPEN_ITEMS #357 phase 1 (HMap/Inventory on loewenhome.com).
#
#   python -I Export-HomeboxInventory.py <out.json> [base_url]      base_url default http://192.168.1.159
#
# READ-ONLY. Every request is an HTTP GET (enforced in get(): any other method raises). Homebox 0.27.1 on the
# Acer, through its no-login front door (memory reference_homebox_inventory_open). No photos yet.
# Sibling tools: homebox_snapshot.py + Sync-HomeboxBackup.ps1 are the nightly DB+photo BACKUP (SQLite level);
# this is the API-level JSON EXPORT for the web app. Different job, same counts proof.
#
# What Homebox 0.27 holds, measured 12-14 from its own /swagger/doc.json + live GETs:
#   - items and locations are ONE table ("entities"); /entity-types names which type is a location.
#   - per item: quantity (int), purchasePrice (per unit; value = price x qty), parent (its location),
#     tags, manufacturer, modelNumber, serialNumber, assetId, description, notes, custom `fields`.
#   - custom fields are typed text / number (INTEGER only) / boolean. 0 are in use today (/entities/fields = []).
#   - there is NO minimum / reorder / stock-level field. A min on-hand level can only live in a custom
#     number field (or in loewenhome.com's own store). Not written here: this script never writes.
#
# Proof built in: item count, location count and total value must equal /groups/statistics, or it exits 1.
import json, re, sys, urllib.request

BASE = (sys.argv[2] if len(sys.argv) > 2 else 'http://192.168.1.159').rstrip('/')
BIN_RE = re.compile(r'\bBin\s+(\d+(?:-\d+)*)', re.I)


def get(path, method='GET'):
    if method != 'GET':
        raise RuntimeError('read-only exporter: refusing ' + method)
    r = urllib.request.Request(BASE + '/api/v1' + path, method='GET', headers={'Accept': 'application/json'})
    with urllib.request.urlopen(r, timeout=60) as x:
        return json.load(x)


def main(out):
    stats = get('/groups/statistics')
    types = {t['id']: t for t in get('/entity-types')}
    tree = get('/entities/tree?withItems=false')

    # locations tree -> flat map with full path; bin = the deepest "Bin N[-N]" name on the path
    locs = {}
    def walk(nodes, path, parent):
        for n in nodes:
            p = path + [n['name']]
            locs[n['id']] = {'id': n['id'], 'name': n['name'], 'parentId': parent, 'path': ' > '.join(p),
                             'bin': next((m.group(1) for m in map(BIN_RE.search, reversed(p)) if m), None)}
            walk(n.get('children') or [], p, n['id'])
    walk(tree, [], None)

    # every item, paged, then its full record (custom fields, notes, model numbers)
    summaries, page = [], 1
    while True:
        r = get(f'/entities?page={page}&pageSize=100')
        summaries += r['items']
        if len(summaries) >= r['total'] or not r['items']:
            break
        page += 1
    items = []
    for s in summaries:
        e = get('/entities/' + s['id'])
        if (e.get('entityType') or {}).get('isLocation'):
            continue
        parent = (e.get('parent') or {}).get('id') or e.get('locationId')
        loc = locs.get(parent, {})
        items.append({
            'id': e['id'], 'assetId': e.get('assetId'), 'name': e['name'],
            'quantity': e.get('quantity'), 'unitValue': e.get('purchasePrice'),
            'value': round((e.get('purchasePrice') or 0) * (e.get('quantity') or 0), 2),
            'locationId': parent, 'locationPath': loc.get('path'), 'bin': loc.get('bin'),
            'tags': sorted(t['name'] for t in (e.get('tags') or [])),
            'manufacturer': e.get('manufacturer') or None, 'modelNumber': e.get('modelNumber') or None,
            'serialNumber': e.get('serialNumber') or None, 'description': e.get('description') or None,
            'notes': e.get('notes') or None, 'archived': e.get('archived'),
            'fields': [{'name': f.get('name'), 'type': f.get('type'), 'text': f.get('textValue'),
                        'number': f.get('numberValue'), 'bool': f.get('booleanValue')} for f in (e.get('fields') or [])],
            'updatedAt': e.get('updatedAt'),
        })

    live = [i for i in items if not i['archived']]
    total = round(sum(i['value'] for i in live), 2)
    proof = {'items': [len(live), stats['totalItems']], 'locations': [len(locs), stats['totalLocations']],
             'value': [total, stats['totalItemPrice']], 'itemsWithoutLocation': sum(1 for i in live if not i['locationPath'])}
    ok = len(live) == stats['totalItems'] and len(locs) == stats['totalLocations'] and abs(total - stats['totalItemPrice']) < 0.01
    json.dump({'source': BASE, 'homebox': get('/status')['build']['version'], 'proof': proof,
               'entityTypes': list(types.values()),
               # 12-14: 36 tags are DEFINED but 0 items carry one (summed /entities?tags=<id> over all 36 = 0);
               # the 12-03 "tagged TimeMaster / Salvage" words live in each item's description text.
               'tags': [{'id': t['id'], 'name': t['name']} for t in get('/tags')],
               'locations': list(locs.values()), 'items': items},
              open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'ok': ok, **proof}))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(main(sys.argv[1]))
