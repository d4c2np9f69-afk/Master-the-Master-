# homebox_snapshot.py - added 2026-12-12. Two jobs, both read-only against the live Homebox.
#
#   python -I homebox_snapshot.py snap <out.db> <hashes.json>                       ON THE ACER
#   python -I homebox_snapshot.py verify <copy.db> <attachments-root> <hashes.json>  ON THE BEAST
#
# snap: a CONSISTENT copy of the live database without stopping Homebox. SQLite's online backup
#   API (what the sqlite3 CLI's .backup does) copies a point-in-time snapshot, including writes
#   still in the -wal file. A raw file copy of a live WAL database can miss or tear recent writes,
#   so it is never used. The live DB is opened mode=ro. The copy is switched to journal_mode=DELETE
#   so it is ONE self-contained file (no -wal/-shm beside it).
# verify: the restore test. Opens the copy read-only, runs integrity_check, counts what the app's
#   own /groups/statistics counts (items = non-location entities, value = price x quantity) for
#   Jeff's group, and checks EVERY attachment in use: the file the DB names exists in the copy, and every
#   file's sha256 equals the sha256 snap took of the SOURCE file on the Acer (byte-for-byte copy).
#   12-12: the file names are NOT content hashes (tested: 0 of 299 match), so the source hashes are
#   the reference. Counts are for GROUP only: the House sign-in account has its own empty group
#   with 8 default locations, which /groups/statistics (Jeff's group) does not count.
# Both print one JSON line.
import hashlib, json, os, sqlite3, sys

LIVE = 'C:/Users/jeffl/Homebox/data/homebox.db'
DATA = 'C:/Users/jeffl/Homebox/app/.data'
GROUP = 'd8ce95fd-8611-4408-be9d-a40a3a1b2e36'   # Jeff's group = the folder name under .data
COUNTS = ("SELECT SUM(t.is_location=0), SUM(t.is_location=1), "
          "ROUND(SUM(CASE WHEN t.is_location=0 THEN e.purchase_price*e.quantity END),2) "
          "FROM entities e JOIN entity_types t ON t.id=e.entity_type_entities WHERE e.archived=0 AND e.group_entities=?")

# A row that something in the inventory still uses: a photo on an item or a place, or the thumbnail of
# such a photo. Deleting a photo in Homebox leaves its thumbnail ROW behind, sometimes with the file
# gone. 12-19 to 12-21 that failed the test three nights in a row (22 files "missing") while every photo
# in use was there. Those rows are counted as leftover_rows, never as missing.
OWNED = '(entity_attachments IS NOT NULL AND entity_attachments IN (SELECT id FROM entities))'
LIVE_ROW = ('(' + OWNED + ' OR id IN (SELECT attachment_thumbnail FROM attachments '
            'WHERE attachment_thumbnail IS NOT NULL AND ' + OWNED + '))')


def sha(f):
    return hashlib.sha256(open(f, 'rb').read()).hexdigest()


def tree(root):
    out = {}
    for d, _, fs in os.walk(root):
        for n in fs:
            f = os.path.join(d, n)
            out[os.path.relpath(f, root).replace(os.sep, '/')] = sha(f)
    return out


def counts(db):
    i, l, v = db.execute(COUNTS, (GROUP,)).fetchone()
    return {'integrity': db.execute('PRAGMA integrity_check').fetchone()[0], 'items': i, 'locations': l, 'value': v}


mode, path = sys.argv[1], sys.argv[2]
if mode == 'snap':
    if os.path.exists(path):
        os.remove(path)
    src = sqlite3.connect('file:' + LIVE + '?mode=ro', uri=True, timeout=30)
    dst = sqlite3.connect(path)
    src.backup(dst)
    src.close()
    dst.execute('PRAGMA journal_mode=DELETE')
    r = counts(dst)
    dst.close()
    r['bytes'] = os.path.getsize(path)
    h = tree(DATA)
    json.dump(h, open(sys.argv[3], 'w'))
    r['source_files'] = len(h)
elif mode == 'verify':
    root, src = sys.argv[3], json.load(open(sys.argv[4]))
    db = sqlite3.connect('file:' + path.replace('\\', '/') + '?mode=ro', uri=True)
    r = counts(db)
    paths = [p for (p,) in db.execute('SELECT DISTINCT path FROM attachments WHERE ' + LIVE_ROW)]
    leftover = db.execute('SELECT COUNT(*) FROM attachments WHERE NOT ' + LIVE_ROW).fetchone()[0]
    db.close()
    copy = tree(root)
    missing = [p for p in paths if p not in copy]
    bad = [p for p in src if copy.get(p) != src[p]]
    r.update({'attachment_files': len(paths), 'source_files': len(src), 'copied_files': len(copy),
              'missing': len(missing), 'hash_mismatch': len(bad), 'leftover_rows': leftover,
              'first_missing': missing[:3], 'first_bad': bad[:3]})
else:
    sys.exit('usage: snap <out.db> <hashes.json> | verify <copy.db> <attachments-root> <hashes.json>')
print(json.dumps(r))
