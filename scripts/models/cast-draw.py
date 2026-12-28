# Draws the JSON that cast-preview.mjs writes: every figure from the given sides, flat shaded, nearest last. PW and PH set a panel's size.
import json,sys,math
from PIL import Image,ImageDraw
src,dst=sys.argv[1],sys.argv[2];yaws=[float(a) for a in sys.argv[3].split(',')] if len(sys.argv)>3 else [0.5,2.2]
D=json.load(open(src));names=list(D);W=int(__import__("os").environ.get("PW","260"));H=int(__import__("os").environ.get("PH","400"))
img=Image.new('RGB',(W*len(yaws)*len(names),H),(200,208,214));dr=ImageDraw.Draw(img)
L=(0.4,0.8,0.45);ln=math.sqrt(sum(a*a for a in L));L=[a/ln for a in L]
for ni,name in enumerate(names):
    d=D[name];P=d['P'];C=d.get('C');cs=d.get('cs',3)
    if d.get('flat'): tris=[(i,i+1,i+2) for i in range(0,len(P)//3,3)]
    else: I=d['I'];tris=[(I[i],I[i+1],I[i+2]) for i in range(0,len(I),3)]
    ys=P[1::3];xs=P[0::3];zs=P[2::3];y0,y1=min(ys),max(ys);r=max(max(xs)-min(xs),max(zs)-min(zs),y1-y0);sc=(H-30)/max(r,1e-6);cx=(max(xs)+min(xs))/2;cz=(max(zs)+min(zs))/2
    for yi,yaw in enumerate(yaws):
        c,s=math.cos(yaw),math.sin(yaw);ox=(ni*len(yaws)+yi)*W+W/2;polys=[]
        for a,b,e in tris:
            pts=[];dep=0;V=[]
            for k in (a,b,e):
                x,y,z=P[k*3]-cx,P[k*3+1],P[k*3+2]-cz;X=x*c+z*s;Z=-x*s+z*c;V.append((X,y,Z));pts.append((ox+X*sc,H-12-(y-y0)*sc));dep+=Z
            u=[V[1][i]-V[0][i] for i in range(3)];w=[V[2][i]-V[0][i] for i in range(3)];n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];l=math.sqrt(sum(q*q for q in n)) or 1
            sh=abs(sum(n[i]/l*L[i] for i in range(3)))*.75+.25
            col=(150,150,140) if (not C or '--mono' in sys.argv) else tuple(int(255*min(1,(sum(C[k*cs+j] for k in (a,b,e))/3)**(1/2.2))) for j in range(3))
            polys.append((dep,pts,tuple(int(q*sh) for q in col)))
        polys.sort(key=lambda t:t[0])
        for _,pts,col in polys: dr.polygon(pts,fill=col)
    dr.text((ni*len(yaws)*W+6,4),name,fill=(0,0,0))
img.save(dst)
