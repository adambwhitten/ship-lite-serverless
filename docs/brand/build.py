"""Build the Ship Lite mark as clean geometry (measured from the source PNG).

Outline of the union of four 1:2-slanted parallelograms (110 wide, 101 thick),
corners rounded with quadratic curves: outer corners r=6, inner notches r=3.
"""
import math, json, sys
PTS=[(110,0),(220,55),(220,156),(110,101),(110,148),(220,203),(220,304),(110,249),
     (110,324),(0,269),(0,168),(110,223),(110,176),(0,121),(0,20),(110,75)]

def cross(o,a,b): return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
def rounded_path(pts, r_out=6.0, r_in=3.0, dx=0, dy=0, scale=1.0):
    n=len(pts); segs=[]
    # orientation: positive area => clockwise in screen coords
    area=sum(pts[i][0]*pts[(i+1)%n][1]-pts[(i+1)%n][0]*pts[i][1] for i in range(n))
    for i in range(n):
        p0,p,p1=pts[i-1],pts[i],pts[(i+1)%n]
        convex = (cross(p0,p,p1)>0) == (area>0)
        r = r_out if convex else r_in
        def towards(a,b,d):
            L=math.dist(a,b); return (a[0]+(b[0]-a[0])*d/L, a[1]+(b[1]-a[1])*d/L)
        segs.append((towards(p,p0,r), p, towards(p,p1,r)))
    f=lambda q: f"{q[0]*scale+dx:.2f} {q[1]*scale+dy:.2f}"
    d=f"M{f(segs[0][2])}"
    for i in range(1,n+1):
        a,c,b=segs[i%n]
        d+=f" L{f(a)} Q{f(c)} {f(b)}"
    return d+" Z", segs

def flatten(pts, r_out=6.0, r_in=3.0, dx=0, dy=0, scale=1.0, steps=8):
    _,segs=rounded_path(pts,r_out,r_in)
    out=[]
    for a,c,b in segs:
        for k in range(steps+1):
            t=k/steps
            x=(1-t)**2*a[0]+2*(1-t)*t*c[0]+t*t*b[0]
            y=(1-t)**2*a[1]+2*(1-t)*t*c[1]+t*t*b[1]
            out.append((x*scale+dx,y*scale+dy))
    return out

if __name__=='__main__':
    d,_=rounded_path(PTS)
    print(d)
