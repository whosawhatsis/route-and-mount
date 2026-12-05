"""Report vendor STEP vertex envelopes and cylindrical axes without a CAD dependency.
Usage: python3 extract-step.py vendor-file.STEP
Values remain in the STEP file's declared coordinate units; this is evidence inspection,
not a general STEP kernel. It does not transform assembly-local placement frames.
"""
import hashlib,json,re,sys
from collections import Counter
from pathlib import Path
source=Path(sys.argv[1]);raw=source.read_bytes();text=raw.decode(errors='replace')
entities={int(n):v.strip() for n,v in re.findall(r'#(\d+)\s*=\s*(.*?);',text,re.S)}
points={n:tuple(map(float,m.groups())) for n,v in entities.items() if (m:=re.match(r"CARTESIAN_POINT\s*\([^,]*,\s*\(\s*([-+\d.Ee]+)\s*,\s*([-+\d.Ee]+)\s*,\s*([-+\d.Ee]+)\s*\)",v))}
vertices={n:int(re.findall(r'#(\d+)',v)[0]) for n,v in entities.items() if v.startswith('VERTEX_POINT')}
def vertex_bounds(start):
    seen=set();todo=[start];coords=[]
    while todo:
        n=todo.pop()
        if n in seen:continue
        seen.add(n)
        if n in vertices:
            if vertices[n] in points:coords.append(points[vertices[n]])
        else:todo.extend(int(x) for x in re.findall(r'#(\d+)',entities.get(n,'')))
    return [[min(p[i] for p in coords),max(p[i] for p in coords)] for i in range(3)] if coords else None
solids=[];cylinders=[]
for n,v in entities.items():
    if v.startswith(('MANIFOLD_SOLID_BREP','SHELL_BASED_SURFACE_MODEL','OPEN_SHELL','CLOSED_SHELL')):
        solids.append({'entity':n,'name':v[:120],'vertexBounds':vertex_bounds(n)})
    if v.startswith('CYLINDRICAL_SURFACE'):
        refs=list(map(int,re.findall(r'#(\d+)',v)));placement=entities[refs[0]];r2=list(map(int,re.findall(r'#(\d+)',placement)))
        cylinders.append({'entity':n,'origin':points.get(r2[0]),'axis':entities.get(r2[1],'') if len(r2)>1 else '', 'radius':float(v.rsplit(',',1)[-1].strip(' )\n'))})
print(json.dumps({'source':str(source),'sha256':hashlib.sha256(raw).hexdigest(),'unitDeclarations':re.findall(r'(?:CONVERSION_BASED_UNIT|SI_UNIT)\s*\([^;]+',text),'solids':solids,'cylinders':cylinders},indent=2))
