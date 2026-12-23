#!/usr/bin/env python3
"""Profil détaillé (altitude + pente du terrain) le long des traces de jour d'un data.js de dossier.
FR : RGE ALTI + LiDAR HD (pentes.py). CH : swissALTI3D 2 m (service profile de geo.admin.ch, 5 lignes décalées).
IT : TINITALY 1.1 (INGV, 10 m, CC BY 4.0, https://tinitaly.pi.ingv.it/Download_Area1_1.html), tuiles GeoTIFF locales ; hors d'Italie : swissALTI3D.
Usage : pentes_jour.py data.js sortie.json [--raids a,b] [--tinitaly dossier_de_tif]. L'Italie demande rasterio et --tinitaly.
Sortie JSON {raid-jour: {prof:[[km,alt,pente]], passages:[...], src, lidar}}."""
import json, math, sys, subprocess, concurrent.futures as cf
sys.path.insert(0, '/tmp/outils-ski/scripts')
import pentes as P
B = 20.0; PAS = 25.0
SECT = P.SECT

def wgs2lv95(lat, lon):
    p = (lat * 3600 - 169028.66) / 10000; l = (lon * 3600 - 26782.5) / 10000
    E = 2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3
    N = 1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3
    return E, N

def ch_profile(EN):
    out = []
    for i in range(0, len(EN), 400):
        lot = EN[i:i + 400]
        if len(lot) == 1: lot = lot + [(lot[0][0] + 0.5, lot[0][1])]
        geom = json.dumps({'type': 'LineString', 'coordinates': [[round(e, 2), round(n, 2)] for e, n in lot]})
        r = subprocess.run(['curl', '-s', '--fail', '--max-time', '90', '-X', 'POST', 'https://api3.geo.admin.ch/rest/services/profile.json',
                            '--data-urlencode', 'geom=' + geom, '--data-urlencode', 'sr=2056', '--data-urlencode', f'nb_points={len(lot)}',
                            '--data-urlencode', 'distinct_points=true'], capture_output=True, text=True, check=True).stdout
        js = json.loads(r)
        # on rattache chaque point renvoyé au sommet d'entrée le plus proche
        got = {}
        for x in js:
            k = min(range(len(lot)), key=lambda j: (lot[j][0] - x['easting']) ** 2 + (lot[j][1] - x['northing']) ** 2)
            if (lot[k][0] - x['easting']) ** 2 + (lot[k][1] - x['northing']) ** 2 < 4: got[k] = x['alts'].get('DTM2') or x['alts'].get('COMB')
        out += [got.get(j) for j in range(len(EN[i:i + 400]))]
    return out

def grille_ch(pts):
    EN = [wgs2lv95(lat, lon) for lon, lat in pts]
    offs = {'c': (0, 0), 'e': (B, 0), 'w': (-B, 0), 'n': (0, B), 's': (0, -B)}
    with cf.ThreadPoolExecutor(5) as ex:
        R = dict(zip(offs, ex.map(lambda o: ch_profile([(e + o[0], n + o[1]) for e, n in EN]), offs.values())))
    prof = []
    for k in range(len(pts)):
        c, e, w, n, s = (R[x][k] for x in 'cewns')
        if None in (c, e, w, n, s): prof.append(None); continue
        gx, gy = (e - w) / (2 * B), (n - s) / (2 * B)
        az = (math.degrees(math.atan2(-gx, -gy)) + 360) % 360
        pe = math.degrees(math.atan(math.hypot(gx, gy)))
        prof.append({'z': c, 'pente': pe, 'zone': pe, 'or': SECT[int((az + 22.5) // 45) % 8], 'mnt': 'swissALTI3D'})
    return prof

def calc(Z, k):
    g = Z[9 * k:9 * k + 9]
    if len(g) < 9 or None in g: return None
    nw, n, ne, w, c, e, sw, so, se = g
    gx, gy = (e - w) / (2 * B), (n - so) / (2 * B)
    az = (math.degrees(math.atan2(-gx, -gy)) + 360) % 360
    zone = 0
    for (a1, b1, c1, d1) in ((nw, n, w, c), (n, ne, c, e), (w, c, sw, so), (c, e, so, se)):
        cx, cy = ((b1 + d1) - (a1 + c1)) / (2 * B), ((a1 + b1) - (c1 + d1)) / (2 * B)
        zone = max(zone, math.degrees(math.atan(math.hypot(cx, cy))))
    return {'z': c, 'pente': math.degrees(math.atan(math.hypot(gx, gy))), 'zone': zone, 'or': SECT[int((az + 22.5) // 45) % 8]}

TIFS = []
def alt_it(pts):
    """Altitude TINITALY interpolée (bilinéaire) ; None hors couverture."""
    import rasterio
    from rasterio.warp import transform
    from rasterio.windows import Window
    out = [None] * len(pts)
    for f in TIFS:
        with rasterio.open(f) as ds:
            xs, ys = transform('EPSG:4326', ds.crs or 'EPSG:32632', [p[0] for p in pts], [p[1] for p in pts])
            rc = []
            for i, (x, y) in enumerate(zip(xs, ys)):
                c, l = ~ds.transform * (x, y); c -= 0.5; l -= 0.5
                if out[i] is None and 0 <= c < ds.width - 1 and 0 <= l < ds.height - 1: rc.append((i, l, c))
            if not rc: continue
            l0, c0 = int(min(x[1] for x in rc)), int(min(x[2] for x in rc))
            A = ds.read(1, window=Window(c0, l0, int(max(x[2] for x in rc)) - c0 + 2, int(max(x[1] for x in rc)) - l0 + 2))
            for i, l, c in rc:
                a, b = int(l), int(c); g = [float(A[a - l0 + u][b - c0 + v]) for u in (0, 1) for v in (0, 1)]
                if min(g) <= 0 or any(math.isnan(z) or z == ds.nodata for z in g): continue
                u, v = l - a, c - b
                out[i] = (g[0] * (1 - v) + g[1] * v) * (1 - u) + (g[2] * (1 - v) + g[3] * v) * u
    return out

def mailles(pts):
    q = []
    for lon, lat in pts:
        dl = B / 111320.0; dn = B / (111320.0 * math.cos(lat * math.pi / 180))
        q += [(lon + i * dn, lat + j * dl) for j in (1, 0, -1) for i in (-1, 0, 1)]
    return q

def grille_it(pts):
    Z = alt_it(mailles(pts)); prof = []
    for k in range(len(pts)):
        x = calc(Z, k)
        if x: x['mnt'] = 'TINITALY'
        prof.append(x)
    trous = [k for k, x in enumerate(prof) if not x]
    if trous:
        for k, x in zip(trous, grille_ch([pts[k] for k in trous])): prof[k] = x
    return prof

def grille_fr(pts):
    q = mailles(pts)
    Z = P.altitudes(q)
    prof = []
    for k in range(len(pts)):
        x = calc(Z, k)
        if x: x['mnt'] = 'RGE ALTI'
        prof.append(x)
    raides = [k for k, x in enumerate(prof) if x and (x['pente'] >= 25 or x['zone'] >= 30)]
    if raides:
        try: ZL = P.altitudes([q[9 * k + j] for k in raides for j in range(9)], 'ign_lidar_hd_mnt_mono_wld')
        except Exception: ZL = []
        for i, k in enumerate(raides):
            x = calc(ZL[9 * i:9 * i + 9], 0) if ZL else None
            if x:
                prof[k].update(z=x['z'], pente=x['pente'], or_=x['or'], mnt='LiDAR HD'); prof[k]['or'] = x['or']
                prof[k]['zone'] = max(prof[k]['zone'], x['pente'])
    return prof

def analyse(track, pays):
    brut = [(lon, lat) for lat, lon in track]
    pts, cum = P.densifie(brut, PAS)
    prof = {'CH': grille_ch, 'IT': grille_it}.get(pays, grille_fr)(pts)
    ok = [i for i, x in enumerate(prof) if x]
    lis = {}
    for i in ok:
        v = [prof[j]['pente'] for j in (i - 1, i, i + 1) if 0 <= j < len(prof) and prof[j]]
        lis[i] = sum(v) / len(v)
    out = [[round(cum[i] / 1000, 3), round(prof[i]['z']), round(lis[i], 1)] for i in ok]
    # passages : pente lissée ≥ 30°, trous < 75 m fusionnés
    seg, cur = [], None
    for i in ok:
        if lis[i] >= 30:
            if cur and cum[i] - cum[cur['i1']] <= 75: cur['i1'] = i; cur['ix'].append(i)
            else:
                if cur: seg.append(cur)
                cur = {'i0': i, 'i1': i, 'ix': [i]}
    if cur: seg.append(cur)
    pas = []
    for s in seg:
        ix = s['ix']; L = cum[s['i1']] - cum[s['i0']] + PAS
        mx = max(lis[i] for i in ix); zone = max(prof[i]['zone'] for i in ix)
        ors = {}
        for i in ix: ors[prof[i]['or']] = ors.get(prof[i]['or'], 0) + 1
        o = max(ors, key=ors.get)
        imx = max(ix, key=lambda i: lis[i])
        if not (mx >= 35 or (mx >= 30 and L >= 150)): continue
        niv = 'hot' if mx >= 40 or (mx >= 35 and L >= 200) else 'warn' if mx >= 35 else 'info'
        pas.append({'km0': round(cum[s['i0']] / 1000, 2), 'km1': round(cum[s['i1']] / 1000, 2), 'z0': round(min(prof[i]['z'] for i in ix)), 'z1': round(max(prof[i]['z'] for i in ix)),
                    'max': round(mx), 'zone': round(zone), 'or': o, 'long': round(L / 25) * 25, 'niv': niv, 'lat': round(pts[imx][1], 5), 'lon': round(pts[imx][0], 5),
                    'lidar': any(prof[i]['mnt'] == 'LiDAR HD' for i in ix)})
    trou = sum(1 for x in prof if not x) / len(prof)
    nl = sum(1 for x in prof if x and x['mnt'] == 'LiDAR HD')
    return {'prof': out, 'passages': pas, 'mnt': sorted({x['mnt'] for x in prof if x}), 'trou': round(trou * 100), 'n': len(prof), 'lidar': nl,
            'part30': round(100 * sum(1 for i in ok if lis[i] >= 30) / max(1, len(ok))), 'pmax': round(max(lis.values())) if lis else None}

if __name__ == '__main__':
    import argparse, glob
    ap = argparse.ArgumentParser(description=__doc__); ap.add_argument('data'); ap.add_argument('sortie'); ap.add_argument('--raids'); ap.add_argument('--tinitaly')
    a = ap.parse_args(); choix = a.raids.split(',') if a.raids else None
    TIFS += sorted(glob.glob(a.tinitaly + '/**/*.tif', recursive=True)) if a.tinitaly else []
    D = json.loads(open(a.data).read().split('=', 1)[1].rstrip().rstrip(';'))
    jobs = []
    for r in D['raids']:
        if choix and r['id'] not in choix: continue
        p = r.get('pays', []); pays = 'IT' if 'IT' in p and TIFS else 'CH' if 'CH' in p else 'FR'
        if 'IT' in p and 'FR' not in p and not TIFS: sys.exit(r['id'] + ' : --tinitaly manquant')
        for d in r['days']:
            if d.get('tracks'): jobs.append((r['id'] + '-' + d['id'], max(d['tracks'], key=lambda t: len(t['pts']))['pts'] if len(d['tracks']) > 1 and False else d['tracks'][0]['pts'], pays))
    res = {}
    def run(j):
        try: return j[0], analyse(j[1], j[2])
        except Exception as e: return j[0], {'err': str(e)}
    with cf.ThreadPoolExecutor(6) as ex:
        for k, v in ex.map(run, jobs):
            res[k] = v; print(k, v.get('err') or f"n={v['n']} trou={v['trou']}% lidar={v['lidar']} pmax={v['pmax']} passages={len(v['passages'])}", file=sys.stderr, flush=True)
    json.dump(res, open(a.sortie, 'w'), ensure_ascii=False)
