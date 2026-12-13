import os, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/downloads/noor-dental'
os.makedirs(OUT, exist_ok=True)

def add(z, path, arc):
    for dirpath, dirnames, filenames in os.walk(path):
        dirnames[:] = [d for d in dirnames if d not in ('node_modules', '.git', 'build')]
        for f in filenames:
            full = os.path.join(dirpath, f)
            rel = os.path.relpath(full, ROOT)
            z.write(full, os.path.join(arc, rel))

apps = {'reception': 'noor-dental-reception', 'doctor': 'noor-dental-chairside', 'assistant': 'noor-dental-assistant'}
for app, name in apps.items():
    zp = os.path.join(OUT, name + '.zip')
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        add(z, os.path.join(ROOT, 'apps', app), name)
        add(z, os.path.join(ROOT, 'core'), name)
        add(z, os.path.join(ROOT, 'scripts'), name)
        for f in ['README.md', 'package.json']:
            z.write(os.path.join(ROOT, f), os.path.join(name, f))
        shots = os.path.join(OUT, 'screenshots', app)
        for f in sorted(os.listdir(shots)):
            z.write(os.path.join(shots, f), os.path.join(name, 'screenshots', app, f))
    print(name, os.path.getsize(zp) // 1024, 'KB')

zp = os.path.join(OUT, 'noor-dental-suite.zip')
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    add(z, ROOT, 'noor-dental')
    for app in apps:
        shots = os.path.join(OUT, 'screenshots', app)
        for f in sorted(os.listdir(shots)):
            z.write(os.path.join(shots, f), os.path.join('noor-dental', 'screenshots', app, f))
print('suite', os.path.getsize(zp) // 1024, 'KB')
