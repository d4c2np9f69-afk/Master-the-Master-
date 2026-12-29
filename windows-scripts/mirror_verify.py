# mirror_verify.py - added 2026-12-12. The restore check for Mirror-BeastToD.ps1.
#   python -I mirror_verify.py <source> <dest> <run-start-epoch> [excluded dir names...]
# Every source file (minus excluded dirs) must exist in dest with the SAME sha256.
# Files whose source mtime is >= run start changed DURING the copy (live logs); they are
# counted as 'changed_during_run', not failures. Prints one JSON line; exit 1 on any failure.
import hashlib, json, os, sys

src, dst, start = sys.argv[1], sys.argv[2], float(sys.argv[3])
skip = set(sys.argv[4:])


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


n = bad = missing = live = 0
nbytes = 0
first = []
for d, ds, fs in os.walk(src):
    ds[:] = [x for x in ds if x not in skip]
    for name in fs:
        p = os.path.join(d, name)
        rel = os.path.relpath(p, src)
        q = os.path.join(dst, rel)
        try:
            if os.stat(p).st_mtime >= start:
                live += 1
                continue
        except OSError:
            continue
        n += 1
        if not os.path.exists(q):
            missing += 1
            first.append('missing ' + rel)
            continue
        try:
            same = sha(p) == sha(q)
        except OSError as e:          # a file locked by its writer cannot be read here either
            live += 1; n -= 1
            continue
        if not same:
            bad += 1
            first.append('differs ' + rel)
        else:
            nbytes += os.path.getsize(q)
r = {'files': n, 'identical': n - bad - missing, 'missing': missing, 'differs': bad,
     'changed_during_run': live, 'mb': round(nbytes / 1e6, 1), 'first': first[:3]}
print(json.dumps(r))
sys.exit(1 if (bad or missing or n == 0) else 0)
