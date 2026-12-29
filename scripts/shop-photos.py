# Shop window strips from CC0 photographs: the test Daniel asked for on 29 Dec 2026 ("can we test a few with copyright
# free images?"). The game shows them with ?photos=1 (src/copenhagen/shops.js PHOTO_STRIPS); without it the painted bays.
#   python3 -I scripts/shop-photos.py <dir with the photographs> public/materials
# A strip is four square bays (512 px a bay, 2.1 m of window), as src/copenhagen/shop-pictures.js paints them.
# Things keep their real size: a shelf cell of vases is 0.7 m, a rail of dresses 1.35 m wide and as high as the pane.
#
# The photographs are from the WordPress Photo Directory (wordpress.org/photos): "Photo contributors submit their
# original content under the CC0 license." Fetched at 768 px on 29 Dec 2026 and saved under these names:
#   dress-window.jpg   wordpress.org/photos/photo/25368db8c7/  Alina Kakshapati  pd.w.org/2025/09/25368db8c74f20559.48129645-768x1024.jpg
#   clothes-rack.jpg   wordpress.org/photos/photo/25968db8bc/  Alina Kakshapati  pd.w.org/2025/09/25968db8bc33e64e0.11342595-768x1199.jpg
#   folded-shirts.jpg  wordpress.org/photos/photo/2526b228c9/  Rashed Hossain    pd.w.org/2026/12/2526b228c9a1d6129.13720751-768x576.jpg
#   white-vases.jpg    wordpress.org/photos/photo/7786a0c299/  Manjil Aryal      pd.w.org/2026/05/7786a0c2996675ed2.44618407-768x800.jpeg
#   ribbed-vases.jpg   wordpress.org/photos/photo/8266a0858d/  Manjil Aryal      pd.w.org/2026/05/8266a0858d78a1e41.40454802-768x929.jpeg
#   pots-on-shelf.jpg  wordpress.org/photos/photo/5766a08586/  Manjil Aryal      pd.w.org/2026/05/5766a0858615dde79.16910680-768x979.jpeg
# No shop's name or mark is kept: the gold shape behind the dummy's head in dress-window.jpg is painted out (it may be
# the shop's mark), and pots-on-shelf.jpg is cut at x 640 (a packet with lettering stands right of it).
import sys,os
from PIL import Image,ImageDraw,ImageFilter,ImageOps,ImageEnhance
src,out=sys.argv[1],sys.argv[2];U=512
def load(n): return Image.open(os.path.join(src,n)).convert('RGB')
def cover(im,w,h,cx=.5,cy=.5):
    s=max(w/im.width,h/im.height);im=im.resize((max(w,round(im.width*s)),max(h,round(im.height*s))),Image.LANCZOS)
    x=round((im.width-w)*cx);y=round((im.height-h)*cy);return im.crop((x,y,x+w,y+h))
def shade(im,top=.82,foot=.9):
    # darker under the shelf above and a little towards the foot: a cell lit from the front
    w,h=im.size;g=Image.new('L',(1,h));
    for y in range(h):
        t=y/h;v=top+(1-top)*min(1,t/.22) if t<.22 else 1-(1-foot)*max(0,(t-.8)/.2);g.putpixel((0,y),int(255*v))
    return Image.composite(im,Image.new('RGB',im.size,(20,18,16)),g.resize((w,h)))
def shelves(cells,cols,rows,board=(214,198,172),upright=(196,180,156),wall=(232,228,220)):
    bay=Image.new('RGB',(U,U),wall);d=ImageDraw.Draw(bay);bw=7;cw=U//cols;ch=(U-bw*(rows+1))//rows
    for r in range(rows):
        for c in range(cols):
            im=shade(cover(cells[(r*cols+c)%len(cells)],cw-4,ch));bay.paste(im,(c*cw+2,bw+r*(ch+bw)))
    for r in range(rows+1):
        y=r*(ch+bw);d.rectangle((0,y,U,y+bw-1),fill=board);d.line((0,y+bw-1,U,y+bw-1),fill=(150,136,112))
    for c in range(cols+1):
        x=min(U-3,c*cw);d.rectangle((x-1,0,x+2,U),fill=upright)
    return bay
def tall(im,wall,cx=.5):
    # a photograph as high as the pane, its own width; the wall's colour either side, feathered
    h=U;w=round(im.width*h/im.height);im=im.resize((w,h),Image.LANCZOS)
    if w>=U: x=round((w-U)*cx);return im.crop((x,0,x+U,h))
    bay=Image.new('RGB',(U,U),wall);g=Image.new('L',(1,U));[g.putpixel((0,y),int(255*(1-.2*max(0,(y/U-.6)/.4)-.08*max(0,(.15-y/U)/.15)))) for y in range(U)];bay=Image.composite(bay,Image.new('RGB',(U,U),(60,56,54)),g.resize((U,U)))
    m=Image.new('L',(w,h),255);dm=ImageDraw.Draw(m);f=26
    for i in range(f): dm.line((i,0,i,h),fill=int(255*i/f));dm.line((w-1-i,0,w-1-i,h),fill=int(255*i/f))
    bay.paste(im,((U-w)//2,0),m);return bay
def strip(bays):
    s=Image.new('RGB',(U*4,U))
    for i,b in enumerate(bays): s.paste(b,(i*U,0))
    return s
def glass(s):
    # the street's light on the glass and a darker foot, as the painted bays have
    w,h=s.size;o=Image.new('L',(w,h),0);d=ImageDraw.Draw(o)
    for i in range(4):
        x=i*U;d.polygon([(x+U*.08,0),(x+U*.3,0),(x+U*.12,h),(x-U*.1,h)],fill=26);d.polygon([(x+U*.62,0),(x+U*.7,0),(x+U*.52,h),(x+U*.44,h)],fill=14)
    o=o.filter(ImageFilter.GaussianBlur(9));s=Image.composite(Image.new('RGB',(w,h),(255,255,255)),s,o)
    g=Image.new('L',(1,h));[g.putpixel((0,y),int(255*(1-.16*max(0,(y/h-.72)/.28)))) for y in range(h)]
    return Image.composite(s,Image.new('RGB',(w,h),(12,12,14)),g.resize((w,h)))
os.makedirs(out,exist_ok=True)
# homeware: shelves of vases and pots
wv,rv,ps=load('white-vases.jpg'),load('ribbed-vases.jpg'),load('pots-on-shelf.jpg').crop((0,0,640,979))
home=[wv.crop((40,330,728,800)),rv.crop((0,380,768,929)),ps.crop((0,90,640,560)),ps.crop((0,520,640,979)),ImageOps.mirror(wv.crop((40,330,728,800))),ImageOps.mirror(rv.crop((0,380,768,929))),wv.crop((0,60,768,560)),ImageOps.mirror(ps.crop((0,90,640,560))),rv.crop((0,150,768,700))]
def rot(l,k): return l[k:]+l[:k]
glass(strip([shelves(rot(home,k),3,3) for k in (0,2,4,7)])).save(os.path.join(out,'shop-home.jpg'),quality=84)
# folded shirts: two cells a row, three rows
fs=load('folded-shirts.jpg');fold=[fs.crop((20,180,400,400)),fs.crop((380,170,760,390)),fs.crop((0,330,380,560)),fs.crop((380,300,760,520)),ImageOps.mirror(fs.crop((60,230,440,450))),fs.crop((200,120,580,340))]
glass(strip([shelves(rot(fold,k),2,3,board=(96,78,60),upright=(84,68,52),wall=(226,222,214)) for k in (0,1,3,4)])).save(os.path.join(out,'shop-folded.jpg'),quality=84)
# dresses: a rail as high as the pane, and the dummy in the window (the gold shape behind its head painted out: it may be a shop's mark)
rack=load('clothes-rack.jpg');dw=load('dress-window.jpg');d=ImageDraw.Draw(dw);wallc=(236,232,238)
for poly in ([(330,0),(700,0),(700,470),(600,445),(505,235),(470,200),(395,0)],[(480,190),(650,230),(650,460),(596,440),(510,250)]): d.polygon(poly,fill=wallc)
head=load('dress-window.jpg').crop((385,160,500,300));hm=Image.new('L',head.size,0);ImageDraw.Draw(hm).ellipse((6,4,96,104),fill=255);ImageDraw.Draw(hm).rectangle((20,90,90,140),fill=255);hm=hm.filter(ImageFilter.GaussianBlur(2));dw.paste(head,(385,160),hm)   # the dummy's own head and neck back over the paint
soft=dw.filter(ImageFilter.GaussianBlur(5));m=Image.new('L',dw.size,0);dm=ImageDraw.Draw(m);dm.polygon([(320,0),(710,0),(710,480),(580,450),(505,300),(500,150),(385,150),(385,0)],fill=255);m=m.filter(ImageFilter.GaussianBlur(4));dw=Image.composite(soft,dw,m)
dummy=dw.crop((120,110,620,1024))
glass(strip([tall(dummy,wallc),tall(rack,(214,212,216)),tall(ImageOps.mirror(dummy),wallc),tall(ImageOps.mirror(rack),(214,212,216))])).save(os.path.join(out,'shop-dresses.jpg'),quality=84)
print([(n,os.path.getsize(os.path.join(out,n))) for n in ('shop-dresses.jpg','shop-folded.jpg','shop-home.jpg')])
