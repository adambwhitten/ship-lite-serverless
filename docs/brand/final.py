import sys, math
sys.path.insert(0,'.')
from build import PTS, cross
R=(13,4,14)
def corners():
    n=len(PTS); area=sum(PTS[i][0]*PTS[(i+1)%n][1]-PTS[(i+1)%n][0]*PTS[i][1] for i in range(n))
    out=[]
    for i in range(n):
        p0,p,p1=PTS[i-1],PTS[i],PTS[(i+1)%n]
        v1=(p0[0]-p[0],p0[1]-p[1]); v2=(p1[0]-p[0],p1[1]-p[1])
        ang=math.degrees(math.acos((v1[0]*v2[0]+v1[1]*v2[1])/(math.hypot(*v1)*math.hypot(*v2))))
        convex=(cross(p0,p,p1)>0)==(area>0)
        r=(R[0] if ang<90 else R[1]) if convex else R[2]
        def tw(a,b,d):
            L=math.dist(a,b); return (a[0]+(b[0]-a[0])*d/L, a[1]+(b[1]-a[1])*d/L)
        out.append((tw(p,p0,r),p,tw(p,p1,r)))
    return out
def path_d(dx=0,dy=0,s=1.0):
    cs=corners(); f=lambda q:f"{q[0]*s+dx:.2f} {q[1]*s+dy:.2f}".replace('.00','')
    d=f"M{f(cs[0][2])}"
    for i in range(1,len(cs)+1):
        a,c,b=cs[i%len(cs)]; d+=f"L{f(a)}Q{f(c)} {f(b)}"
    return d+"Z"
def flat(dx=0,dy=0,s=1.0,steps=12):
    pts=[]
    for a,c,b in corners():
        for k in range(steps+1):
            t=k/steps
            pts.append((((1-t)**2*a[0]+2*(1-t)*t*c[0]+t*t*b[0])*s+dx, ((1-t)**2*a[1]+2*(1-t)*t*c[1]+t*t*b[1])*s+dy))
    return pts
if __name__=='__main__': print(path_d())
