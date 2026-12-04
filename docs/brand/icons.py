"""Render Ship Lite app icons (1024px, macOS icon grid) in three variants."""
import math, sys
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0,'.')
from final import flat

N=1024; SS=2; TILE=824; OFF=(N-TILE)//2
def squircle(size, n=5.0, steps=720):
    a=size/2; pts=[]
    for i in range(steps):
        t=2*math.pi*i/steps; c,s=math.cos(t),math.sin(t)
        x=a*math.copysign(abs(c)**(2/n),c); y=a*math.copysign(abs(s)**(2/n),s)
        pts.append((x+a,y+a))
    return pts

def lattice(draw, w, h, scale, ox, oy, fill):
    """Tile the mark's own parallelogram on its lattice: column k at x=110k,
    rows every 148, each column 20 higher than the one before."""
    from final import corners  # unused; pieces drawn as plain rounded quads below
    for k in range(-2, int(w/(110*scale))+3):
        for j in range(-3, int(h/(148*scale))+4):
            x=ox+110*k*scale; y=oy+(148*j-20*k)*scale
            quad=[(x,y),(x+110*scale,y+55*scale),(x+110*scale,y+156*scale),(x,y+101*scale)]
            draw.polygon(quad, fill=fill)

def icon(bg_top, bg_bottom, mark_rgb, pattern=None):
    W=N*SS
    base=Image.new('RGBA',(W,W),(0,0,0,0))
    # vertical gradient tile
    grad=Image.new('RGBA',(W,W))
    gd=ImageDraw.Draw(grad)
    for y in range(W):
        t=y/(W-1); c=tuple(int(bg_top[i]+(bg_bottom[i]-bg_top[i])*t) for i in range(3))
        gd.line([(0,y),(W,y)],fill=c+(255,))
    if pattern:
        pd=ImageDraw.Draw(grad)
        lattice(pd,W,W,scale=2.35*SS,ox=-60*SS,oy=-40*SS,fill=pattern)
    mask=Image.new('L',(W,W),0)
    ImageDraw.Draw(mask).polygon([(x*SS+OFF*SS,y*SS+OFF*SS) for x,y in squircle(TILE)],fill=255)
    base.paste(grad,(0,0),mask)
    # mark: ~46% of tile height, centred
    h=TILE*0.46; s=h/324; w=220*s
    dx=(N-w)/2; dy=(N-h)/2
    md=ImageDraw.Draw(base)
    md.polygon([(x*SS,y*SS) for x,y in flat(dx=dx,dy=dy,s=s)],fill=mark_rgb+(255,))
    # soft drop shadow like macOS icons
    shadow=Image.new('RGBA',(W,W),(0,0,0,0))
    sm=mask.filter(ImageFilter.GaussianBlur(14*SS))
    shadow.paste((0,0,0,90),(0,int(10*SS)),sm)
    out=Image.alpha_composite(shadow,base)
    return out.resize((N,N),Image.LANCZOS)

variants={
  'brand': icon((30,30,28),(10,10,9),(245,244,239),pattern=(22,22,20,255)),
  'dark':  icon((8,8,8),(0,0,0),(236,235,230)),
  'light': icon((250,249,245),(232,230,223),(20,20,19)),
}
for name,im in variants.items():
    im.save(f'icon-{name}-1024.png')
sheet=Image.new('RGBA',(3*560,560),(128,128,128,255))
for i,(name,im) in enumerate(variants.items()):
    sheet.paste(im.resize((520,520),Image.LANCZOS),(i*560+20,20),im.resize((520,520),Image.LANCZOS))
sheet.save('icons-sheet.png')
print('ok')
