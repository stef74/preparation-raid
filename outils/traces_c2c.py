"""Tracés précis à partir de tracés approchés (gabarit dossier CAF).
Construit un réseau avec les géométries camptocamp du secteur (itinéraires + sorties avec trace GPS,
ski de rando) et calcule, entre deux points de passage successifs, le plus court chemin qui suit
ce réseau (hors réseau : coût x4). Usage : from traces_c2c import Reseau ; R=Reseau(bbox_pts, cache) ;
R.trace(points_de_passage) -> [[lat,lon],...]. Cache JSON dans cache_dir."""
import json,math,os,heapq,urllib.request
import numpy as np
from scipy.spatial import cKDTree
API='https://api.camptocamp.org'
def get(u,cache):
    f=os.path.join(cache,''.join(c if c.isalnum() else '_' for c in u)[-150:]+'.json')
    if os.path.exists(f):return json.load(open(f))
    r=urllib.request.Request(API+u,headers={'User-Agent':'dossier-caf/1.0'})
    d=json.loads(urllib.request.urlopen(r,timeout=30).read());json.dump(d,open(f,'w'));return d
def merc(la,lo):return lo*20037508.34/180,math.log(math.tan((90+la)*math.pi/360))*6378137
def inv(x,y):return math.degrees(2*math.atan(math.exp(y/6378137))-math.pi/2),x*180/20037508.34
def densify(l,pas=40):
    o=[l[0]]
    for p,q in zip(l,l[1:]):
        n=max(1,int(math.dist(p,q)//pas))
        o+=[(p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n) for k in range(1,n+1)]
    return o
class Reseau:
    def __init__(s,pts,cache,act='skitouring',marge=3000,sorties=True):
        os.makedirs(cache,exist_ok=True)
        xs,ys=zip(*[merc(a,b) for a,b in pts])
        bb=f'{min(xs)-marge:.0f},{min(ys)-marge:.0f},{max(xs)+marge:.0f},{max(ys)+marge:.0f}'
        L=[]
        for kind in (['routes','outings'] if sorties else ['routes']):
            for off in range(0,300,100):
                lst=get(f'/{kind}?bbox={bb}&act={act}&limit=100&offset={off}',cache)
                for doc in lst.get('documents',[]):
                    try:g=get(f'/{kind}/{doc["document_id"]}',cache).get('geometry') or {}
                    except Exception:continue
                    gd=g.get('geom_detail')
                    if not gd:continue
                    gj=json.loads(gd);parts=[gj['coordinates']] if gj['type']=='LineString' else gj['coordinates']
                    for c in parts:
                        if len(c)>1:L.append([(p[0],p[1]) for p in c])
                if lst.get('total',0)<=off+100:break
        s.nl=len(L);V=[];E=[]
        for l in L:
            d=densify(l);i0=len(V);V+=d
            E+=[(i0+k,i0+k+1,math.dist(d[k],d[k+1])) for k in range(len(d)-1)]
        s.V=np.array(V) if V else np.zeros((0,2));s.T=cKDTree(s.V) if V else None
        s.adj=[[] for _ in V]
        for a,b,w in E:s.adj[a].append((b,w));s.adj[b].append((a,w))
        if V:  # passages entre lignes proches (coût x1.5)
            for a,b in s.T.query_pairs(60):
                w=math.dist(V[a],V[b])*1.5;s.adj[a].append((b,w));s.adj[b].append((a,w))
    def _chemin(s,a,b,hors=4.0,rayon=500):
        direct=math.dist(a,b)*hors
        if s.T is None:return [a,b]
        A=s.T.query_ball_point(a,rayon);B=set(s.T.query_ball_point(b,rayon))
        if not A or not B:return [a,b]
        dist={};prev={};h=[]
        for i in A:
            w=math.dist(a,s.V[i])*hors;dist[i]=w;prev[i]=None;heapq.heappush(h,(w,i))
        best=(direct,None)
        while h:
            w,i=heapq.heappop(h)
            if w>dist.get(i,1e18) or w>=best[0]:continue
            if i in B:
                t=w+math.dist(s.V[i],b)*hors
                if t<best[0]:best=(t,i)
            for j,c in s.adj[i]:
                nw=w+c
                if nw<dist.get(j,1e18):dist[j]=nw;prev[j]=i;heapq.heappush(h,(nw,j))
        if best[1] is None:return [a,b]
        p=[];i=best[1]
        while i is not None:p.append(tuple(s.V[i]));i=prev[i]
        return [a]+p[::-1]+[b]
    def trace(s,pts,**k):
        P=[merc(a,b) for a,b in pts];out=[P[0]]
        for a,b in zip(P,P[1:]):out+=s._chemin(a,b,**k)[1:]
        # simplification légère (10 m)
        o=[out[0]]
        for p in out[1:]:
            if math.dist(p,o[-1])>=15:o.append(p)
        if o[-1]!=out[-1]:o.append(out[-1])
        return [[round(la,5),round(lo,5)] for la,lo in (inv(x,y) for x,y in o)]
