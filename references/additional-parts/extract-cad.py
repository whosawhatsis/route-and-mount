# Usage: python3 extract-cad.py /path/to/vendor.step
# Extracts assembled vertex bounds without third-party dependencies.
import json,re,sys,pathlib
raw=pathlib.Path(sys.argv[1]).read_text()
e={int(n):v.strip() for n,v in re.findall(r'#(\d+)\s*=\s*(.*?);',raw,re.S)}
pts={n:tuple(map(float,m.groups())) for n,v in e.items() if (m:=re.match(r"CARTESIAN_POINT\s*\([^,]*,\s*\(\s*([-+\d.Ee]+)\s*,\s*([-+\d.Ee]+)\s*,\s*([-+\d.Ee]+)\s*\)",v))}
vp={n:int(re.findall(r'#(\d+)',v)[0]) for n,v in e.items() if v.startswith('VERTEX_POINT')}
import math
refs=lambda v:list(map(int,re.findall(r'#(\d+)',v)))
def vector(n):return list(map(float,re.search(r'\(([-+\d.Ee]+),([-+\d.Ee]+),([-+\d.Ee]+)\)',e[n].replace(' ','')).groups()))
def cross(a,b):return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def axis(n):
 a=refs(e[n]);o=pts[a[0]];z=vector(a[1])if len(a)>1 else[0,0,1];x=vector(a[2])if len(a)>2 else[1,0,0];y=cross(z,x);return o,[x,y,z]
def tr(n,p):
 src,dst=refs(e[n]);a,A=axis(src);b,B=axis(dst);q=[sum((p[k]-a[k])*A[i][k]for k in range(3))for i in range(3)];return[sum(q[i]*B[i][k]for i in range(3))+b[k]for k in range(3)]
def vertices(n):
 seen=set();todo=[n];p=[]
 while todo:
  q=todo.pop()
  if q in seen:continue
  seen.add(q)
  if q in vp:
   if vp[q]in pts:p.append(pts[vp[q]])
  else:todo.extend(refs(e.get(q,'')))
 return p
shapes={n:refs(v)for n,v in e.items()if re.match(r'(?:ADVANCED_BREP_|MANIFOLD_SURFACE_)?SHAPE_REPRESENTATION\(',v)}
links={};child=set()
for n,v in e.items():
 if 'REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION' not in v:continue
 a,b=map(int,re.search(r'REPRESENTATION_RELATIONSHIP\([^#]*#(\d+),#(\d+)\)',v.replace(' ','')).groups());t=int(re.search(r'WITH_TRANSFORMATION\(#(\d+)\)',v).group(1));links.setdefault(b,[]).append((a,t));child.add(a)
for n,v in e.items():
 if v.startswith('SHAPE_REPRESENTATION_RELATIONSHIP('):
  a,b=refs(v);links.setdefault(a,[]).append((b,None));child.add(b)
out=[]
def walk(n,ts):
 for x in shapes.get(n,[]):
  if not any(k in e[x]for k in ['MANIFOLD_SOLID_BREP','SHELL_BASED_SURFACE_MODEL','BREP_WITH_VOIDS']):continue
  p=vertices(x)
  for t in ts:
   if t is not None:p=[tr(t,q)for q in p]
  if p:out.append({'solid':x,'shape':n,'name':e[x][:65],'bounds':[(min(q[i]for q in p),max(q[i]for q in p))for i in range(3)],'points':p,'transforms':ts})
 for c,t in links.get(n,[]):walk(c,[t]+ts)
for n in shapes:
 if n not in child:walk(n,[])
if not out:
 for n,v in e.items():
  if 'SHELL_BASED_SURFACE_MODEL' in v:
   p=vertices(n)
   if p:out.append({'solid':n,'bounds':[(min(q[i]for q in p),max(q[i]for q in p))for i in range(3)],'points':p})
json.dump(out,open(sys.argv[1]+'.flat.json','w'))
for o in out:print(o['solid'],o.get('transforms'),[[round(v,5)for v in b]for b in o['bounds']])