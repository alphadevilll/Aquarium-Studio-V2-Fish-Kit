#!/usr/bin/env python3
"""Aquarium Studio local server (Python 3, standard library only).
Serves this folder, scans models/ into /api/manifest, saves thumbnails and tank layouts,
and downloads three.js into lib/ once so the app also works offline afterwards."""
import http.server, socketserver, webbrowser, os, sys, json, re, struct, threading, math, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT)
CATS = ('fish', 'plants', 'props')
LIB_FILES = {  # local name -> cdn path (three r128, same version the app is written for)
    'three.min.js': 'build/three.min.js', 'GLTFLoader.js': 'examples/js/loaders/GLTFLoader.js',
    'OrbitControls.js': 'examples/js/controls/OrbitControls.js', 'SkeletonUtils.js': 'examples/js/utils/SkeletonUtils.js',
    'BufferGeometryUtils.js': 'examples/js/utils/BufferGeometryUtils.js'}
SAFE = re.compile(r'^[\w .()\-]{1,120}$')

# ---------------------------------------------------------------- GLB inspection (no dependencies)
def read_glb_json(path):
    with open(path, 'rb') as f:
        head = f.read(20)
        if len(head) < 20 or head[:4] != b'glTF': return None
        n = struct.unpack('<I', head[12:16])[0]
        return json.loads(f.read(n))

def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]

def node_matrix(n):
    if 'matrix' in n:
        m = n['matrix']; return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); sx, sy, sz = n.get('scale', [1, 1, 1]); tx, ty, tz = n.get('translation', [0, 0, 0])
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[0][0] * sx, r[0][1] * sy, r[0][2] * sz, tx], [r[1][0] * sx, r[1][1] * sy, r[1][2] * sz, ty],
            [r[2][0] * sx, r[2][1] * sy, r[2][2] * sz, tz], [0, 0, 0, 1]]

def inspect(path):
    j = read_glb_json(path)
    if not j: return None
    nodes = j.get('nodes', []); parent = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []): parent[c] = i
    cache = {}
    def world(i):
        if i not in cache:
            m = node_matrix(nodes[i]); cache[i] = mat_mul(world(parent[i]), m) if i in parent else m
        return cache[i]
    lo = [1e9] * 3; hi = [-1e9] * 3; tris = 0; skinned = False
    for i, n in enumerate(nodes):
        if 'mesh' not in n: continue
        sk = 'skin' in n; skinned = skinned or sk
        W = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] if sk else world(i)
        for p in j['meshes'][n['mesh']]['primitives']:
            a = j['accessors'][p['attributes']['POSITION']]
            if 'min' not in a: continue
            for cx in (a['min'][0], a['max'][0]):
                for cy in (a['min'][1], a['max'][1]):
                    for cz in (a['min'][2], a['max'][2]):
                        for k in range(3):
                            v = W[k][0] * cx + W[k][1] * cy + W[k][2] * cz + W[k][3]
                            lo[k] = min(lo[k], v); hi[k] = max(hi[k], v)
            if 'indices' in p: tris += j['accessors'][p['indices']]['count'] // 3
            else: tris += a['count'] // 3
    if lo[0] > hi[0]: lo = [-.5] * 3; hi = [.5] * 3
    clips = {}
    for a in j.get('animations', []):
        d = 0.0
        for s in a.get('samplers', []):
            m = j['accessors'][s['input']].get('max')
            if m: d = max(d, m[0])
        clips[a.get('name', 'clip')] = round(d, 2)
    top = nodes[0].get('name', '') if nodes else ''
    names = {n.get('name') for n in nodes}
    pack = skinned and ('Hips' in names or bool(re.match(r'^(animal-|green-aphid|praying-mantis|leopard-slug)', top)))
    return {'bbox': [round(v, 4) for v in lo + hi], 'clips': clips, 'skinned': skinned, 'tris': tris,
            'orient': 'pack' if pack else 'auto', 'lights': 'KHR_lights_punctual' in (j.get('extensionsUsed') or [])}

_cache = {}
def scan():
    out = {c: [] for c in CATS}
    for cat in CATS:
        d = os.path.join(ROOT, 'models', cat); files = []
        if os.path.isdir(d): files += [(os.path.join(d, f), f'models/{cat}/{f}') for f in sorted(os.listdir(d))]
        if cat == 'fish':  # loose .glb files directly in models/ count as fish
            r = os.path.join(ROOT, 'models')
            if os.path.isdir(r): files += [(os.path.join(r, f), f'models/{f}') for f in sorted(os.listdir(r)) if os.path.isfile(os.path.join(r, f))]
        for full, rel in files:
            if not full.lower().endswith('.glb'): continue
            mt = os.path.getmtime(full)
            if _cache.get(full, (0,))[0] != mt:
                try: info = inspect(full)
                except Exception as e: info = None; print('  could not read', rel, e)
                _cache[full] = (mt, info)
            info = _cache[full][1]
            if not info: continue
            id_ = os.path.splitext(os.path.basename(full))[0]
            th = f'thumbnails/{cat}/{id_}.png'
            e = {'id': id_, 'cat': cat, 'url': urllib.parse.quote(rel), 'kb': os.path.getsize(full) // 1024, **info}
            if os.path.isfile(os.path.join(ROOT, th)): e['thumb'] = th
            out[cat].append(e)
    basic = os.path.join(ROOT, 'thumbnails', 'basic')
    out['basicThumbs'] = sorted(f[:-4] for f in os.listdir(basic)) if os.path.isdir(basic) else []
    return out

def scan_asset_library():
    """Discover user-added GLBs in assets/ while preserving the legacy models/ scanner."""
    out = {'fish': [], 'plants': [], 'props': []}
    base = os.path.join(ROOT, 'assets')
    if not os.path.isdir(base): return out
    for current, dirs, names in os.walk(base):
        dirs[:] = [d for d in dirs if d not in ('.git', '__pycache__')]
        rel_dir = os.path.relpath(current, base).replace('\\', '/')
        parts = rel_dir.split('/') if rel_dir != '.' else []
        if not parts: continue
        first = parts[0].lower()
        if first == 'fish' or (first == 'custom' and len(parts) > 1 and parts[1].lower() == 'fish'):
            cat = 'fish'
        elif first == 'plants' or (first == 'custom' and len(parts) > 1 and parts[1].lower() == 'plants'):
            cat = 'plants'
        elif first in ('props', 'objects') or (first == 'custom' and len(parts) > 1 and parts[1].lower() in ('props', 'objects')):
            cat = 'props'
        else:
            continue
        for name in sorted(names):
            if not name.lower().endswith('.glb') or re.search(r'_(lo|head|cover|blind|fixed|lo3)\.glb$', name, re.I): continue
            full = os.path.join(current, name)
            try: info = inspect(full)
            except Exception: info = None
            if not info: continue
            rel = os.path.relpath(full, ROOT).replace('\\', '/')
            ident = os.path.splitext(name)[0]
            out[cat].append({'id': ident, 'url': urllib.parse.quote(rel), 'kb': os.path.getsize(full)//1024, **info})
    return out

# ---------------------------------------------------------------- HTTP
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary',
                      '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
    def _json(self, obj, code=200):
        b = json.dumps(obj).encode(); self.send_response(code)
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == '/api/manifest': return self._json(scan())
        if u.path == '/api/asset-library': return self._json(scan_asset_library())
        if u.path == '/api/saves2':
            d = os.path.join(ROOT, 'saves'); os.makedirs(d, exist_ok=True)
            return self._json([{'name': f[:-5], 'mtime': os.path.getmtime(os.path.join(d, f)), 'size': os.path.getsize(os.path.join(d, f))} for f in os.listdir(d) if f.endswith('.json')])
        if u.path == '/api/saves':
            d = os.path.join(ROOT, 'saves'); os.makedirs(d, exist_ok=True)
            return self._json(sorted(f[:-5] for f in os.listdir(d) if f.endswith('.json')))
        return super().do_GET()
    def do_POST(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        n = int(self.headers.get('Content-Length', 0)); body = self.rfile.read(n)
        try:
            if u.path == '/api/thumb':
                cat = q.get('cat', [''])[0]; name = q.get('name', [''])[0]
                if cat not in CATS + ('basic',) or not SAFE.match(name): return self._json({'ok': False}, 400)
                d = os.path.join(ROOT, 'thumbnails', cat); os.makedirs(d, exist_ok=True)
                with open(os.path.join(d, name + '.png'), 'wb') as f: f.write(body)
                return self._json({'ok': True})
            if u.path == '/api/save':
                name = q.get('name', [''])[0]
                if not SAFE.match(name): return self._json({'ok': False}, 400)
                d = os.path.join(ROOT, 'saves'); os.makedirs(d, exist_ok=True)
                with open(os.path.join(d, name + '.json'), 'wb') as f: f.write(body)
                return self._json({'ok': True})
            if u.path == '/api/delete-save':
                name = q.get('name', [''])[0]; p = os.path.join(ROOT, 'saves', name + '.json')
                if SAFE.match(name) and os.path.isfile(p): os.remove(p)
                return self._json({'ok': True})
        except Exception as e:
            return self._json({'ok': False, 'error': str(e)}, 500)
        self._json({'ok': False}, 404)

def fetch_libs():
    os.makedirs(os.path.join(ROOT, 'lib'), exist_ok=True)
    for name, path in LIB_FILES.items():
        dest = os.path.join(ROOT, 'lib', name)
        if os.path.isfile(dest) and os.path.getsize(dest) > 1000: continue
        try:
            data = urllib.request.urlopen('https://cdn.jsdelivr.net/npm/three@0.128.0/' + path, timeout=25).read()
            with open(dest, 'wb') as f: f.write(data)
            print('  downloaded', name)
        except Exception as e:
            print('  (could not download', name, '- the page will load it from the internet instead)'); return

if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    for port in range(8000, 8030):
        try: srv = socketserver.ThreadingTCPServer(('0.0.0.0' if '--lan' in sys.argv else '127.0.0.1', port), H); break
        except OSError: continue
    else: sys.exit('No free port between 8000 and 8029')
    url = f'http://localhost:{port}/'
    if '--lan' in sys.argv:
        import socket
        try:
            _s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); _s.connect(('8.8.8.8', 80)); ip = _s.getsockname()[0]; _s.close()
        except Exception: ip = '<this PC IP>'
        print(f'\n  ON YOUR ANDROID PHONE (same Wi-Fi) open:  http://{ip}:{port}/\n')
    m = scan(); print(f"\n  Aquarium Studio is running at {url}\n  models found: fish {len(m['fish'])}, plants {len(m['plants'])}, props {len(m['props'])}\n  (keep this window open - close it to stop)\n")
    # V2 loads Three.js r187 and its addons as ES modules from jsDelivr; the old r128
    # classic-script downloader is intentionally not started in this branch.
    if '--no-browser' not in sys.argv: threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
