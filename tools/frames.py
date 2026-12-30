
import random
W,H=540,860
WIN=(40,40,460,620)
def in_border(x,y,pad=0):
    wx,wy,ww,wh=WIN
    return not (x>wx-pad and x<wx+ww+pad and y>wy-pad and y<wy+wh+pad)
def border_points(r,n,pad):
    pts=[];tries=0
    while len(pts)<n and tries<n*60:
        tries+=1
        x=r.uniform(6,W-6); y=r.uniform(6,H-6)
        if in_border(x,y,pad): pts.append((x,y))
    return pts
def heart(cx,cy,s):
    k=s/2
    f=lambda v: f"{v:.1f}"
    return (f"M {f(cx)} {f(cy+k*0.95)} C {f(cx-k*1.15)} {f(cy+k*0.15)}, {f(cx-k*1.05)} {f(cy-k*0.95)}, {f(cx-k*0.48)} {f(cy-k*0.95)} "
            f"C {f(cx-k*0.18)} {f(cy-k*0.95)}, {f(cx)} {f(cy-k*0.7)}, {f(cx)} {f(cy-k*0.5)} "
            f"C {f(cx)} {f(cy-k*0.7)}, {f(cx+k*0.18)} {f(cy-k*0.95)}, {f(cx+k*0.48)} {f(cy-k*0.95)} "
            f"C {f(cx+k*1.05)} {f(cy-k*0.95)}, {f(cx+k*1.15)} {f(cy+k*0.15)}, {f(cx)} {f(cy+k*0.95)} Z")
HEART_COLORS=["#C8102E","#E4577A","#8E1537","#F2A0B5","#D7263D","#B03060"]

def heart_sketch(i):
    r=random.Random(100+i*7)
    style=i%10
    n={2:34,9:30}.get(style,20)
    deco=""
    for j,(x,y) in enumerate(border_points(r,n,10)):
        s=r.uniform(28,62)
        rot=r.uniform(-35,35)
        c=r.choice(HEART_COLORS)
        t=f'translate({x:.1f} {y:.1f}) rotate({rot:.1f})'
        d=heart(0,0,s)
        if style==0:
            deco+=f'<path d="{d}" transform="{t}" fill="{c}" opacity="{r.uniform(0.45,1):.2f}"/>'
        elif style==1:
            deco+=f'<path d="{d}" transform="{t}" fill="none" stroke="{c}" stroke-width="{r.uniform(2,3.2):.1f}" opacity="0.92"/>'
        elif style==2:
            deco+=f'<path d="{heart(0,0,s*0.55)}" transform="{t}" fill="{c}" opacity="{r.uniform(0.6,1):.2f}"/>'
        elif style==3:
            deco+=f'<path d="{d}" transform="{t}" fill="none" stroke="{c}" stroke-width="2.2" stroke-linecap="round"/>'
            deco+=f'<path d="{d}" transform="{t} translate(2.5 2) scale(0.9)" fill="none" stroke="{c}" stroke-width="1.3" opacity="0.7"/>'
            for q in range(4):
                x1=-s*0.32+q*s*0.16
                deco+=f'<path d="M {x1:.1f} {-s*0.28:.1f} l {s*0.22:.1f} {s*0.55:.1f}" transform="{t}" stroke="{c}" stroke-width="1.5" opacity="0.7"/>'
        elif style==4:
            deco+=f'<path d="{heart(0,0,s*1.45)}" transform="{t}" fill="{c}" opacity="{r.uniform(0.25,0.5):.2f}"/>'
        elif style==5:
            deco+=f'<path d="{d}" transform="{t}" fill="{"#8E1537" if j%2 else "#B3122F"}" opacity="0.95"/>'
        elif style==6:
            if j%2: deco+=f'<path d="{d}" transform="{t}" fill="none" stroke="{c}" stroke-width="2.6"/>'
            else: deco+=f'<path d="{d}" transform="{t}" fill="{c}" opacity="0.88"/>'
        elif style==7:
            deco+=f'<path d="{d}" transform="{t}" fill="{"#E4577A" if j%3==0 else "#F2A0B5"}" opacity="{r.uniform(0.55,0.9):.2f}"/>'
        elif style==8:
            deco+=f'<path d="{d}" transform="{t}" fill="{c}" opacity="0.28"/>'
            deco+=f'<path d="{d}" transform="{t} rotate(5)" fill="none" stroke="{c}" stroke-width="2.1"/>'
        else:
            ss=s*1.25 if j%5==0 else s*0.5
            deco+=f'<path d="{heart(0,0,ss)}" transform="{t}" fill="{c}" opacity="{r.uniform(0.55,1):.2f}"/>'
    return f'<rect width="{W}" height="{H}" rx="10" fill="#F3F1ED"/>'+deco, "", True

CONF=[
 ["#E0457B","#F06AA0","#B8326E","#F7A8C4"],
 ["#C2407A","#E86A9A","#8E2C66","#F3B6CC"],
 ["#D63384","#B5179E","#F15BB5","#FFD6EC"],
 ["#7B4BC4","#A46BE0","#5A2E9E","#D9C2F2"],
 ["#6C4BD8","#4C6FE0","#9B6BE8","#CFC6F7"],
 ["#2F6FD6","#4C8FE8","#1F4FA8","#BBD6F7"],
 ["#1F8FD1","#3FB6D8","#1668A8","#BDE6F2"],
 ["#1E9E8A","#3FC2A0","#15705F","#B8EBDD"],
 ["#7A4BC0","#3E8FD0","#C04B9A","#D7C8F0"],
 ["#E0457B","#7B4BC4","#2F6FD6","#F7A8C4"],
]
def confetti(i):
    r=random.Random(300+i*11)
    pal=CONF[i%10]
    deco=f'<rect width="{W}" height="{H}" rx="10" fill="{pal[2]}"/>'
    for k in range(46):
        deco+=f'<circle cx="{r.uniform(0,W):.1f}" cy="{r.uniform(0,H):.1f}" r="{r.uniform(24,70):.1f}" fill="{r.choice(pal)}" opacity="0.45"/>'
    n=0;tries=0
    while n<900 and tries<20000:
        tries+=1
        x=r.uniform(0,W); y=r.uniform(0,H)
        if not in_border(x,y,2): continue
        n+=1
        c="#FFFFFF" if r.random()<0.18 else r.choice(pal+["#F9D1E0","#E8E2FA"])
        s=r.uniform(6,15); rot=r.uniform(0,180); kind=r.random()
        if kind<0.5:
            deco+=f'<rect x="{-s/2:.1f}" y="{-s/3:.1f}" width="{s:.1f}" height="{s*0.62:.1f}" rx="1" transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})" fill="{c}" opacity="{r.uniform(0.75,1):.2f}"/>'
        elif kind<0.82:
            deco+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s*0.36:.1f}" fill="{c}" opacity="{r.uniform(0.75,1):.2f}"/>'
        else:
            deco+=f'<path d="M0 {-s/2:.1f} L{s/2:.1f} 0 L0 {s/2:.1f} L{-s/2:.1f} 0Z" transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})" fill="{c}" opacity="0.92"/>'
    for k in range(380):
        x=r.uniform(0,W); y=r.uniform(0,H)
        if not in_border(x,y,2): continue
        deco+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r.uniform(0.7,1.6):.1f}" fill="#FFFFFF" opacity="{r.uniform(0.45,0.95):.2f}"/>'
    return deco,"",False

MERM=[
 ["#F6C9DC","#D9C3EE","#BFDDF2","#C9EEDC","#F6EFC0"],
 ["#F9D3C6","#F3C3DF","#D4C6F0","#C3E3F0","#E6F2C4"],
 ["#EBC7EA","#C9C2F1","#B9DDF4","#C4EFD9","#F7F0BE"],
 ["#F7D0DD","#E2C8EE","#C6D8F4","#CBEEDA","#F4EDBE"],
 ["#F4C4D2","#D7BFEA","#B7D6F1","#BFEAD6","#F2EBBB"],
 ["#F8D6E4","#DCC9F0","#C4E0F5","#CFEFDF","#F8F2C8"],
 ["#F2CBDD","#CFC4EE","#BDD9F2","#C6EBD8","#F1E9BA"],
 ["#F9D0D0","#EBC6E6","#CFC9F2","#C2E2F3","#D8F0CF"],
 ["#F5C8E0","#D3C2EF","#BBDCF3","#C8EEDB","#F5EEBF"],
 ["#F7D2DF","#DEC7EF","#C2DCF4","#C9EFDD","#F6F0C2"],
]
def mermaid(i,uid):
    r=random.Random(500+i*13)
    p=MERM[i%10]
    x2,y2=[(1,1),(0,1),(1,0),(0.8,1)][i%4]
    stops="".join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in zip([0,0.27,0.52,0.76,1],p))
    defs=(f'<linearGradient id="mg{uid}" x1="0" y1="0" x2="{x2}" y2="{y2}">{stops}</linearGradient>'
          f'<linearGradient id="ms{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.42" stop-color="#fff" stop-opacity="0.42"/><stop offset="0.56" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
          f'<radialGradient id="mr{uid}"><stop offset="0" stop-color="#fff" stop-opacity="0.6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>')
    deco=f'<rect width="{W}" height="{H}" rx="10" fill="url(#mg{uid})"/><rect width="{W}" height="{H}" rx="10" fill="url(#ms{uid})"/>'
    for k in range(6):
        deco+=f'<ellipse cx="{r.uniform(0,W):.1f}" cy="{r.uniform(0,H):.1f}" rx="{r.uniform(70,150):.0f}" ry="{r.uniform(50,110):.0f}" fill="url(#mr{uid})" opacity="0.55"/>'
    for k in range(120):
        x=r.uniform(0,W); y=r.uniform(0,H)
        if not in_border(x,y,2): continue
        deco+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r.uniform(0.6,1.7):.1f}" fill="#fff" opacity="{r.uniform(0.3,0.8):.2f}"/>'
    return deco,defs,False

RAIN=[
 ["#1B2340","#28305C"],
 ["#1B4A9E","#2A66C0"],
 ["#6DB4DB","#9ED0EA"],
 ["#55C6D4","#A6DB78"],
 ["#D2DE45","#F2D23A"],
 ["#F5A623","#F8CC4E"],
 ["#E8452C","#F2704F"],
 ["#E8455A","#F28AA0"],
 ["#AD2E88","#CE4E9C"],
 ["#4A235A","#6C2E74"],
]
def rainbow(i,uid):
    p=RAIN[i%10]
    defs=(f'<linearGradient id="rg{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p[0]}"/><stop offset="1" stop-color="{p[1]}"/></linearGradient>'
          f'<linearGradient id="rs{uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0.10"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></linearGradient>')
    deco=f'<rect width="{W}" height="{H}" rx="10" fill="url(#rg{uid})"/><rect width="{W}" height="{H}" rx="10" fill="url(#rs{uid})"/>'
    return deco,defs,False

def frame_svg(kind,style,uid):
    if kind=="heart": deco,defs,paper=heart_sketch(style)
    elif kind=="confetti": deco,defs,paper=confetti(style)
    elif kind=="mermaid": deco,defs,paper=mermaid(style,uid)
    else: deco,defs,paper=rainbow(style,uid)
    wx,wy,ww,wh=WIN
    edge="#D5D1CA" if paper else "rgba(0,0,0,0.16)"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="frame-svg" aria-hidden="true"><defs>{defs}'
            f'<mask id="fm{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}"><rect width="{W}" height="{H}" rx="10" fill="#fff"/><rect x="{wx}" y="{wy}" width="{ww}" height="{wh}" fill="#000"/></mask>'
            f'</defs><g mask="url(#fm{uid})">{deco}</g>'
            f'<rect x="{wx}" y="{wy}" width="{ww}" height="{wh}" fill="none" stroke="{edge}" stroke-width="2"/>'
            f'<rect x="1" y="1" width="{W-2}" height="{H-2}" rx="10" fill="none" stroke="rgba(0,0,0,0.14)" stroke-width="2"/></svg>')

if __name__=="__main__":
    html='<html><body style="margin:0;background:#777;display:flex;flex-wrap:wrap;gap:6px;padding:6px">'
    u=0
    for k in ["heart","confetti","mermaid","rainbow"]:
        for i in range(10):
            html+=(f'<div style="position:relative;width:108px;height:172px;background:#222">'
                   f'<img src="assets/film-portra.jpg" style="position:absolute;left:{40/540*100}%;top:{40/860*100}%;width:{460/540*100}%;height:{620/860*100}%;object-fit:cover">'
                   f'<div style="position:absolute;inset:0">{frame_svg(k,i,"t"+str(u))}</div></div>')
            u+=1
    html+='</body></html>'
    html=html.replace('class="frame-svg"','class="frame-svg" width="100%" height="100%"')
    open("frames-test.html","w").write(html)
    print("ok")
