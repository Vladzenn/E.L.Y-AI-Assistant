"""Cascade House: generate the Blender scene and runtime batches from cascade.json."""
import bpy, os, math, json, random
from math import cos,sin,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(42)
plan=json.load(open('design/cascade.json'))
batches={}
ivory='f8f1e5'; ash='c7beb1'; oak='ca9568'; walnut='78513e'; metal='263440'; aqua='479d9c'; gold='dfaa62'; jade='367660'; sky='83c6d6'
def solid(x,y,z,w,h,d,c,k='body',radius=0,count=0,top=1):
    vs,fs,cs=batches.setdefault((level,k),([],[],[]))
    start=len(vs)
    if count:
        outline=[(w*cos(i*2*pi/count)/2,d*sin(i*2*pi/count)/2) for i in range(count)]
    else:
        r=min(w/2,d/2,radius)
        outline=[]
        for i,(a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for j in range(4 if r else 1):
                angle=pi*(i/2+j/6)
                outline.append((a*(w/2-r)+r*cos(angle),b*(d/2-r)+r*sin(angle)))
    n=len(outline)
    for dy,s in [(-h/2,1),(h/2,top)]:
        vs.extend((x+s*u,-z-s*v,y+dy) for u,v in outline)
    fs.append(tuple(range(start,start+n)))
    fs.append(tuple(reversed(range(start+n,start+2*n))))
    for j in range(n):
        a=start+j;b=start+(j+1)%n
        fs.append((a,a+n,b+n,b))
    cs.extend([c]*(n+2))
def disk(x,y,z,d,h,c,t=1,k='body',n=16):
    solid(x,y,z,d,h,d,c,k,count=n,top=t)
def leaf(x,z,r=.68,y=0):
    disk(x,y+r*.31,z,r*.64,.62*r,'bc7558',1.3,n=9)
    for i in range(6):
        a=i*pi/3
        disk(x+r*.18*sin(a),y+r*(.82+i*.047),z+r*.18*cos(a),r*.58,r*(.81+i*.11),rng.choice([jade,'5c985f','89a457']),.12,n=6)
def chair(x,z,col=jade,f=1):
    disk(x,.26,z,.42,.48,metal,.65,n=8)
    solid(x,.48,z,.75,.16,.75,col,radius=.16)
    solid(x,.84,z+f*.32,.75,.72,.14,col,radius=.06)
def rail(x,z,X,Z):
    for y,h,c,k in [(.5,1,sky,'glass'),(1.02,.055,metal,'body'),(.065,.09,metal,'body')]:
        solid((x+X)/2,y,(z+Z)/2,max(.062,abs(X-x)),h,max(.062,abs(Z-z)),c,k)
    for a,b in [(x,z),(X,Z)]:solid(a,.52,b,.065,1.04,.065,metal)
def wall(x,z,X,Z,k):
    axis=x==X
    length=math.hypot(X-x,Z-z)
    def segment(a,y,w,h,d,c,key,offset=0):
        solid((x if axis else min(x,X)+a)+(offset if axis else 0),y,(min(z,Z)+a if axis else z)+(0 if axis else offset),d if axis else w,h,w if axis else d,c,key)
    mid=length/2
    if k=='balustrade':rail(x,z,X,Z);return
    if k in ['door','entry']:
        key='door'+('Z' if axis else 'X')+str(len(batches))
        segment(mid,2.97,length,.76,.22,ivory,'partition' if k=='door' else 'south')
        segment(mid,1.29,length,2.58,.113,walnut,key)
        for i in range(5):segment(length*(i+.5)/5,1.3,length*.18,2.49,.121,oak if k=='door' else metal,key)
        segment(length-.16,1.22,.055,.7,.19,gold,key)
        return
    if k=='garage':
        segment(mid,1.65,length,3.3,.2,metal,'south')
        for j in range(10):segment(mid,.15+.28*j,length-.18,.25,.12,'475361','south',.135)
        for a in [.08,length-.08]:segment(a,1.66,.16,3.32,.43,ash,'south')
        segment(mid,3.11,length-.1,.04,.06,ivory,'southLight',.17)
        return
    if k.endswith('Glass'):
        normal=k[:-5]
        segment(mid,1.66,length,3.32,.04,sky,k)
        n=math.ceil(length/1.55)
        for i in range(n+1):segment(i*length/n,1.658,.068,3.316,.128,metal,normal)
        for y in [.075,2.81,3.28]:segment(mid,y,length,.088,.144,metal,normal)
    else:
        segment(mid,1.66,length+.016,3.32,.205,ivory if k!='partition' else 'ded2c2',k)
        segment(mid,.084,length,.156,.231,walnut,k)
        if k in ['east','west']:
            for j in range(7):segment(mid,.32+j*.45,length,.012,.216,ash,k)
            for i in range(6):segment(.18+i*.26,1.64,.13,3.28,.41,walnut,k)
    segment(mid,.18,length,.36,.2,ash,'sill')
def stair():
    for side in [-1,1]:
        for i in range(10):
            z=-5-(i+.5)*.34 if side<0 else -8.4+(i+.5)*.34
            y=(i+1)*.18+(0 if side<0 else 1.8)
            solid(side,y-.1,z,1.79,.2,.34,walnut,'stairs')
            solid(side,y-.024,z,1.81,.048,.36,oak,'stairs')
            solid(.14*side,y+.39,z,.042,.78,.042,metal,'stairs')
            solid(.14*side,y+.81,z,.085,.092,.36,metal,'stairs')
    solid(0,1.68,-9.2,4,.24,1.6,oak,'stairs')
def furnish(name,x,z,w,d,c):
    if name=='car':
        solid(x,.41,z,w,.64,d,metal,radius=.38)
        solid(x,.77,z,w,.57,d,c,radius=.34)
        solid(x,1.25,z-.15,w-.18,.63,d-.98,'182b3a',radius=.49,top=.8)
        solid(x,1.59,z-.18,w*.74,.08,d*.57,c,radius=.31)
        for s in [-1,1]:
            solid(x+s*.7,.87,z+d/2,.58,.108,.04,ivory,'light')
            for a in [-1,1]:solid(x+s*w*.47,.33,z+a*1.46,.27,.66,.76,metal,radius=.12)
    if name=='bed':
        sign=1 if x>0 else -1
        solid(x,.041,z,3.49,.065,4.54,c,radius=.32)
        solid(x,.3,z,w,.43,d,walnut,radius=.134)
        solid(x,.63,z,w,.35,d,ivory,radius=.18)
        solid(x+sign*1.47,.81,z,.16,1.59,d+.18,walnut)
        for j in range(8):solid(x+sign*1.36,1.14,z+(j-3.5)*.293,.11,.74,.279,oak)
        solid(x-sign*.45,.85,z,2.11,.23,2.4,c,radius=.14)
        solid(x+sign*.48,.98,z,.236,.052,2.29,ivory)
        solid(x+sign*.94,.86,z,.78,.17,1.52,ivory,radius=.25)
        for a in [-1,1]:
            xx=x+sign*1.07;zz=z+a*1.68
            disk(xx,.35,zz,.71,.7,oak)
            disk(xx,.94,zz,.09,.5,metal)
            disk(xx,1.23,zz,.47,.37,ivory,.68,'light')
    if name=='bath':
        solid(x,.026,z,w+.32,.043,d+.35,'91aeae')
        disk(x-.6,.34,z+.54,.54,.67,ivory)
        disk(x-.6,.69,z+.54,.37,.04,sky)
        solid(x+.55,.41,z+.6,.89,.8,.65,walnut)
        disk(x+.55,.87,z+.6,.58,.16,ivory,1.18)
        solid(x,.08,z-.51,w,.096,.91,ivory)
        solid(x+.46,.996,z-.065,w-.96,1.91,.041,sky,'glass')
        disk(x+.84,1.12,z-.68,.036,2.26,metal)
        disk(x+.79,2.19,z-.59,.246,.064,gold)
    if name in ['desk','island','table','dining','coffee']:
        height=.51 if name=='coffee' else .96 if name in ['dining','island'] else .82
        solid(x,height/2,z,w*.78,height,d*.58,walnut,radius=.12)
        solid(x,height,z,w,.135,d,ivory if name=='island' else oak,radius=.148)
        if name=='desk':
            solid(x,1.28,z-.18,1.25,.74,.115,metal)
            solid(x,1.28,z-.11,1.154,.64,.026,'365675')
            for j in range(5):solid(x-.18+.04*j,1.46-j*.095,z-.089,.55+j*.056,.029,.014,sky)
            solid(x,.91,z+.25,.79,.052,.29,ash)
            chair(x,z+1.22)
        if name=='table':
            for j in [-1,1]:
                for a in [-1,1]:chair(x+a*.89,z+j*1.15,'986750',j)
        if name=='dining':
            for a in [-1,1]:
                for j in [-1,1]:
                    disk(x+a*.51,1.055,z+j*.8,.48,.04,ivory)
                    disk(x+a*1.26,.27,z+j*.8,.52,.51,walnut)
                    disk(x+a*1.26,.52,z+j*.8,.76,.13,'42666b')
        if name=='island':
            solid(x+.91,1.04,z,1.54,.06,.96,metal)
            for i in [-1,1]:
                for j in [-1,1]:disk(x+.91+.35*i,1.08,z+j*.22,.31,.02,ash)
        if name=='coffee':leaf(x,z,.5,height+.09)
    if name=='sofa':
        col='466578' if z<0 else '458379'
        solid(x,.046,z-1,w+1,.059,3.6,'c7956a',radius=.28)
        solid(x,.3,z,w,.52,d,col,radius=.23)
        solid(x,.77,z+.51,w,1,.26,col,radius=.12)
        for i in range(4):
            xx=x+(i-1.5)*w/4
            solid(xx,.55,z-.115,w/4-.032,.17,d-.28,'8eb3ad',radius=.11)
            if i in [0,3]:solid(xx,.881,z+.17,.68,.66,.275,'efbc70',radius=.125)
    if name=='screen':
        solid(x,1.65,z,w,2.67,d,metal)
        solid(x,1.65,z+.23,w-.22,2.44,.05,'254468')
        for i in range(22):solid(x+(i-10.5)*.19,1.58,z+.27,.096,.3+.82*abs(sin(i*.41)),.03,aqua)
    if name=='run':
        solid(x,.27,z,w,.35,d,metal,radius=.16)
        solid(x,.46,z,w*.75,.07,d*.8,'53606c')
        for j in [-1,1]:solid(x+j*.56,1,z-.86,.09,1.52,.09,ash)
        solid(x,1.66,z-.86,1.23,.51,.16,metal)
    if name=='plant':leaf(x,z,w)
    if name=='piano':
        solid(x,.66,z,w,1.32,d,metal,radius=.14)
        for i in range(26):solid(x+.49,1.356,z+(i-12.5)*.094,.36,.074,.084,ivory)
        disk(x+1.18,.25,z,.71,.51,walnut)
    if name=='seat':
        solid(x,.32,z,w,.6,d,jade,radius=.29)
        solid(x,.73,z+.41,w,.88,.16,jade)
    if name=='pool':
        solid(x,.26,z,w,.48,d,ivory,radius=.21)
        solid(x,.51,z,w-.26,.052,d-.27,'319db7',radius=.19)
        for j in range(18):solid(x+rng.uniform(-4.9,4.9),.54,z+rng.uniform(-.97,.97),.74,.01,.024,sky)
    if name=='pergola':
        for a in [-1,1]:
            for b in [-1,1]:solid(x+a*w*.48,1.52,z+b*d*.47,.136,3.04,.136,metal)
            solid(x,3.01,z+a*d*.47,w,.18,.16,metal)
        for j in range(21):solid(x+(j-10)*w/21,3.13,z,.158,.16,d+.26,oak)
    if name in ['kitchen','shelf','closet']:
        h=2.35 if name!='kitchen' else 1
        solid(x,h/2,z,w,h,d,walnut)
        for j in range(6):
            solid(x+(j-2.5)*w/6,h/2,z,w/6-.036,h-.09,d+.04,oak)
        if name=='kitchen':
            solid(x,1.03,z,w+.08,.09,d+.1,ivory)
            solid(x,1.74,z-.31,w,1.6,.16,walnut)
            for j in range(6):solid(x+(j-2.5)*w/6,2.32,z,w/6-.041,.86,.65,'496468')
            leaf(x+2,z,.85,1.08)
        if name=='shelf':
            for i in range(4):
                solid(x,.4+i*.52,z+.28,w,.062,.49,walnut)
                for j in range(16):solid(x+(j-7.5)*.194,.6+i*.52,z+.32,.16,.38,.21,rng.choice([aqua,ivory,gold,'a44342']))
def grounds():
    solid(0,-.51,1,36,.74,30,'679263',radius=.81)
    solid(-10.5,-.11,11,9,.105,10,'b3b4ae')
    for j in range(5):
        for i in range(5):solid(-14.1+1.8*i,-.04,7+2*j,1.775,.082,1.97,'c9c6be')
    x,z,r=plan['fountain']
    solid(x,-.079,z,2.1,.16,10.8,ash)
    disk(x,-.047,z,7.36,.111,'c6b59c',n=52)
    disk(x,.12,z,4.52,.31,ivory,n=44)
    disk(x,.292,z,4.19,.061,'409eb2',n=44)
    disk(x,.83,z,.89,1.1,ash,.58)
    disk(x,1.49,z,1.51,.35,ivory,1.37,n=32)
    disk(x,1.679,z,1.97,.052,'388ea7',n=32)
    disk(x,1.95,z,.32,.55,sky,.35,'water')
    for j in range(12):
        a=j*pi/6
        for i in range(9):
            t=i/8
            disk(x+cos(a)*(1+t*.58),1.69-1.33*t*t,z+sin(a)*(1+t*.58),.069,.084+t*.33,'9de0ed',.94,'water',6)
    for i in range(11):solid(3.16+i*.97,-.069,10.6,.895,.14,1.46,ash)
    for j in range(14):solid(13,-.069,9.59-j*1.16,1.54,.143,1.045,ash)
    for x in [-4.62,2.62]:
        for z in [6.1,14.68]:
            disk(x,.24,z,.28,.64,metal);disk(x,.66,z,.27,.24,ivory,k='light')
    for x,z in [(i,-12.18) for i in range(-15,17,4)]+[(16,i) for i in range(-8,16,5)]+[(-16.4,i) for i in range(-7,6,4)]+[(5,14),(10,14)]:
        disk(x,1.28,z,.41,2.87,walnut,.62,n=8)
        for j in range(3):
            disk(x+.28*j,2.57+j*.56,z,2.51-.44*j,1.65,rng.choice(['35725e','497f53','639955']),.34,n=9)
        leaf(x-1,z+1,.88,-.14)
    for j in range(3):
        solid(8,.18,7+j*.21,3,.13,.18,oak)
    for x in [6.89,9.11]:solid(x,.08,7.2,.18,.4,.76,metal)
    for x,z in [(-6,6.56),(1.43,7.53),(8.95,7.5),(-9,7.5)]:
        solid(x,1.62,z,.31,3.42,.31,metal,'support')
    for x in [-5.75,2.61]:
        solid(x,1.62,5.33,.4,3.3,.56,ash,'south')
    for i in range(12):solid(-5.66+.276*i,1.64,5.37,.103,3.28,.23,walnut,'south')
    solid(-1,3.22,5.69,4.72,.19,1.64,metal,'south')
    solid(-1,3.107,6.38,4.5,.049,.049,gold,'southLight')
for f in plan['floors']:
    level=f['level']
    if level==0:grounds()
    for x,z,X,Z in f['slabs']:
        solid((x+X)/2,-.15,(z+Z)/2,X-x,.3,Z-z,ivory,'deck')
        for i in range(round(Z-z)):
            solid((x+X)/2,.006,z+i+.5,X-x-.009,.013,.994,rng.choice(['cfb696','d7c1a5','d6bda0']) if level in [1,2] else rng.choice(['e2d9c9','ddd7cf']),'deck')
    for segment in f['walls']:wall(*segment)
    for item in f['items']:furnish(*item)
    if level<3:stair()
    if level:
        solid(0,-.19,-7.5,4,.11,5,metal,'well')
        for j in range(3):solid(1,-.05-.07*j,-5.18-.34*j,1.82,.08,.34,oak,'well')
    if level==1:
        for x in [-10,10]:rail(x,5,x,8)
        rail(-10,8,10,8)


    if level==2:
        solid(0,-.15,4,20.48,.30,2.27,ivory,'deck')
        rail(-10,5,10,5)
        for x in [-10,10]:rail(x,3,x,5)
        for x in [-9.73,9.73]:
            for i in range(6):solid(x+(i-2.5)*.16,1.65,3.46,.084,3.32,.79,metal,'south')
        for x in [-3,3]:solid(x,1.66,3.65,.24,3.32,1.5,ivory,'south')
    if level==3:
        for x in [-10,10]:rail(x,-10,x,3)
        rail(-10,3,10,3);rail(-10,-10,-2,-10);rail(2,-10,10,-10)
        solid(0,3.47,-7.5,4.5,.31,5.49,ivory,'cap')
        solid(0,-.16,3.63,20.59,.30,1.38,ivory,'deck')
        solid(0,-.33,4.18,19.84,.04,.075,ivory,'southLight')
    # A recessed stone portal on the living level carries the cantilevered suite terrace.
    if level==1:
        for x in [-3.13,1.13]:
            solid(x,1.64,5.45,.29,3.32,1.22,'c3aa91','south')
            solid(x+.09,1.69,6.08,.034,3.23,.03,gold,'southLight')
        solid(-1,3.15,5.55,4.56,.3,1.39,'c3aa91','south')
        solid(-1,2.964,6.11,4.02,.052,.06,ivory,'southLight')
        for j in range(8):
            solid(-9.65+j*.24,1.65,5.23,.084,3.3,.55,walnut,'south')
        for x in [-8.8,8.8]:leaf(x,5.8,1.04)
        for x in [-13.92,-11.88]:leaf(x,4.44,1.09)
        rail(-14.93,-1,-14.93,6);rail(-14.93,6,-10,6);rail(-14.93,-1,-10,-1)
    if level==2:
        # Wood screens shade the bathroom glazing, leaving corner windows clear.
        for sign in [-1,1]:
            for j in range(10):
                solid(sign*(3.36+j*.262),1.64,3.39,.13,3.28,.51,walnut,'south')
                solid(sign*(3.36+j*.262),1.64,-10.13,.13,3.28,.36,walnut,'north')
            for x in [6.51,8.87]:leaf(x*sign,4.18,.72)
        solid(0,3.21,3.85,6.33,.19,1.34,metal,'south')
        solid(0,3.1,4.47,5.96,.059,.05,ivory,'southLight')
    if level in [1,2]:
        for x in [-6.5,6.5]:
            solid(x,3.16,4.76 if level==1 else 2.81,5.4,.054,.11,ivory,'southLight')
    if level==3:
        solid(6.33,1.44,-9.58,6.26,2.87,.19,walnut)
        solid(6.33,2.87,-9.12,6.41,.2,1.27,metal)
        for x in [-1.76,1.76]:
            for j in range(6):solid(x, .39+.46*j,-4.83,.39,.449,.32,ash,'south')
    if level==0:
        for x in [-5.78,3.12,9.71]:
            solid(x,1.68,5.54,.46,3.36,.7,walnut,'south')
        for x in [-3.5,1.5]:leaf(x,5.93,1.2)
        for j in range(22):
            a=2*pi*j/22
            disk(-1+cos(a)*3.36,.015,10.6+sin(a)*3.36,.165,.045,ivory,k='light',n=8)
        for x in [-14,-11,-8]:
            solid(x,3.18,6.49,2.46,.048,.08,ivory,'southLight')
        for i in range(4):
            leaf(5.5+i*1.1,12.28,.66,-.11)
        for i in range(12):
            leaf(12.12,-6.66+i*1.12,.7,-.11)
# Indexed meshes in Blender Z-up coordinates. Runtime stores the same geometry Y-up.
mats={};output=[]
for (level,k),(vertices,faces,palette) in batches.items():
    mesh=bpy.data.meshes.new(k)
    mesh.from_pydata(vertices,[],faces)
    keys=list(dict.fromkeys(palette))
    for c in keys:
        if c not in mats:
            mat=mats[c]=bpy.data.materials.new(c)
            mat.diffuse_color=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(0.46 if c==sky else 1,)
        mesh.materials.append(mats[c])
    for p,c in zip(mesh.polygons,palette):p.material_index=keys.index(c)
    obj=bpy.data.objects.new(str(level+1)+' '+k,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.z=level*3.6
    if k=='well':obj.hide_set(True);obj.hide_render=True
    mesh.update()
    mesh.calc_loop_triangles()
    pts=[round(num,4) for v in mesh.vertices for num in (v.co.x,v.co.z,-v.co.y)]
    tris=[]
    for tri in mesh.loop_triangles:tris.extend([*tri.vertices,int(keys[tri.material_index],16)])
    output.append(dict(key=k,level=level,p=pts,t=tris))
with open('src/cascade.json','w') as file:json.dump(output,file,separators=(',',':'))
# Bake depth separation into the runtime export after every regeneration.
import subprocess
subprocess.run(['node','design/separate-surfaces.mjs','--write'],check=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('design/Cascade.blend'),compress=True)
print('Batches',len(output),'Triangles',sum(len(a['t'])//4 for a in output))
