"""Furniture and whole cabins for the accommodation, drawn only on the ship. Metres.

The back of every piece is the plane y = 0 and it stands on z = 0; its front looks towards -y. A cabin is one piece: its
back is the wall with the door, and the room lies in front of it. src/core/rooms.ts says where each piece stands."""
import math
from common import *
from deck import fitting
import kit
kit.MATS.update({
    'oak': ('c69c66', 0, .6, 'plain'), 'walnut': ('7d5636', 0, .6, 'plain'), 'sheet': ('f1efe9', 0, .9, 'fabric'), 'blanket': ('3f6f94', 0, .9, 'fabric'), 'plaid': ('8a4a3c', 0, .9, 'fabric'), 'sofa': ('4f7077', 0, .9, 'fabric'), 'sofab': ('8a6f55', 0, .9, 'fabric'),
    'seatr': ('a8483a', 0, .8, 'fabric'), 'seatb': ('3d5f80', 0, .8, 'fabric'), 'screen': ('16262f', 0, .25, 'plain'), 'tile': ('dfe5e6', 0, .4, 'plain'), 'leafg': ('4f8a48', 0, .9, 'plain'), 'soil': ('4a3a2c', 0, .9, 'plain'), 'card': ('b98f5e', 0, .9, 'plain'), 'mint': ('8fc1ae', 0, .6, 'plain'), 'mat': ('3b6f8f', 0, .9, 'plain'), 'felt': ('2f6b4a', 0, .9, 'fabric')})
def F(name, tris=1500, least=None): # every piece is one part
    def deco(fn):
        def draw():
            with part('Piece'): fn()
        fitting(name, tris=tris, detail=.42, **({'least': least} if least else {}))(draw); return fn
    return deco

def legs(x0, x1, y0, y1, h, r=.02, mat='steel'): [bx(x - r, x + r, y - r, y + r, 0, h, mat) for x in (x0, x1) for y in (y0, y1)]
def bed_(w=.95, l=2.05, cover='blanket', pillows=1):
    """Head at y = 0. Drawers below, and a board so that nobody rolls out at sea."""
    bx(-w / 2, w / 2, -l, 0, 0, .42, 'oak'); bx(-w / 2 + .03, w / 2 - .03, -l + .03, -.03, .42, .58, 'sheet'); bx(-w / 2 + .01, w / 2 - .01, -l + .02, -.62, .56, .62, cover)
    for i in range(pillows): x = (i - (pillows - 1) / 2) * w / pillows; box((x, -.28, .64), (w / pillows * .78, .38, .12), 'sheet', .02)
    bx(-w / 2, w / 2, -.04, 0, 0, 1.0, 'oak'); [bx(s * w / 2 - .02, s * w / 2 + .02, -l + .1, -1.2, .4, .7, 'oak') for s in (-1, 1)]; [bx(-w * .4, w * .4, -l - .006, -l, z, z + .012, 'steel') for z in (.3, .15)]
def chair_(mat='seatb', arms=False):
    bx(-.23, .23, -.23, .23, .42, .5, mat); bx(-.23, .23, .19, .25, .5, .92, mat); legs(-.2, .2, -.2, .2, .42, .016)
    if arms: [bx(s * .25 - .025, s * .25 + .025, -.2, .22, .64, .68, 'dark') for s in (-1, 1)]; [bx(s * .25 - .015, s * .25 + .015, -.02, .02, .44, .64, 'steel') for s in (-1, 1)]
def desk_chair():
    bx(-.28, .28, -.03, .03, .05, .1, 'dark'); bx(-.03, .03, -.28, .28, .05, .1, 'dark'); [bx(x - .025, x + .025, y - .025, y + .025, 0, .055, 'rubber') for x, y in ((-.255, 0), (.255, 0), (0, -.255), (0, .255))]; cz(.1, .42, .03, 'steel', seg=10); bx(-.24, .24, -.24, .24, .42, .5, 'seatb'); bx(-.22, .22, .2, .26, .47, 1.05, 'seatb')
def desk_(w=1.3, d=.65, top='oak'):
    bx(-w / 2, w / 2, -d, 0, .71, .75, top); bx(w / 2 - .42, w / 2 - .02, -d + .03, 0, 0, .71, top); bx(-w / 2, -w / 2 + .04, -d + .03, 0, 0, .71, top); [bx(w / 2 - .38, w / 2 - .06, -d + .015, -d + .03, z, z + .19, 'sheet') for z in (.06, .28, .5)]
def monitor(x=0, y=-.2, z=.75): bx(x - .1, x + .1, y - .08, y + .08, z, z + .015, 'dark'); bx(x - .02, x + .02, y, y + .02, z, z + .14, 'dark'); bx(x - .27, x + .27, y - .03, y, z + .1, z + .43, 'dark'); bx(x - .25, x + .25, y - .034, y - .03, z + .12, z + .41, 'screen'); bx(x - .21, x + .21, y - .32, y - .18, z, z + .02, 'dark')
def wardrobe_(w=1.1, d=.6, h=2.1, mat='oak'): bx(-w / 2, w / 2, -d, 0, 0, h, mat); [bx(-w / 2 + w / 2 * i + .015, -w / 2 + w / 2 * (i + 1) - .015, -d - .015, -d, .08, h - .03, 'sheet' if mat == 'oak' else mat) for i in (0, 1)]; [bx(s * .05 - .008, s * .05 + .008, -d - .04, -d - .015, 1.0, 1.25, 'steel') for s in (-1, 1)]
def sofa_(w=2.0, mat='sofa'):
    bx(-w / 2, w / 2, -.82, 0, .06, .26, 'dark'); legs(-w / 2 + .06, w / 2 - .06, -.76, -.06, .065, .03, 'dark'); n = max(2, round(w / .7)); cw = (w - .3) / n
    [box((-w / 2 + .15 + cw * (i + .5), -.47, .36), (cw - .015, .66, .2), mat, .02) for i in range(n)]; [box((-w / 2 + .15 + cw * (i + .5), -.12, .64), (cw - .015, .2, .42), mat, .02) for i in range(n)]; [bx(s * (w / 2 - .075) - .075, s * (w / 2 - .075) + .075, -.82, 0, .1, .6, mat) for s in (-1, 1)]
def low_table(w=1.0, d=.55, mat='walnut'): bx(-w / 2, w / 2, -d / 2, d / 2, .4, .44, mat); legs(-w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, .4, .02, 'dark'); [bx(-w / 2, w / 2, s * d / 2 - .01, s * d / 2 + .01, .4, .47, mat) for s in (-1, 1)]
def wet_(w=1.7, d=2.1):
    """Bathroom built as one unit: shower, toilet and basin. Open above, like the cabins."""
    h = 2.1; t = .04; bx(-w / 2, w / 2, -d, 0, 0, .06, 'tile'); bx(-w / 2, w / 2, -t, 0, .06, h, 'tile'); bx(-w / 2, -w / 2 + t, -d, 0, .06, h, 'tile'); bx(w / 2 - t, w / 2, -d, -1.25, .06, h, 'tile'); bx(w / 2 - t, w / 2, -.5, 0, .06, h, 'tile'); bx(-w / 2, w / 2, -d, -d + t, .06, h, 'tile')
    bx(w / 2 - t, w / 2 + .01, -1.25, -.5, 1.98, h, 'tile') # above the door
    bx(-w / 2 + t, -w / 2 + .85, -d + t, -d + .85, .06, .12, 'sheet'); bx(-w / 2 + .85, -w / 2 + .87, -d + t, -d + .85, .12, 1.95, 'mint'); cz(1.0, 1.9, .012, 'steel', -w / 2 + .1, -d + .1, seg=8); box((-w / 2 + .2, -d + .2, 1.9), (.22, .22, .03), 'steel'); [bx(-w / 2 + t - .005, -w / 2 + .1, -d + .09, -d + .11, z, z + .02, 'steel') for z in (1.05, 1.8)] # shower
    bx(-w / 2 + .2, -w / 2 + .58, -.25, -t, .06, .8, 'sheet'); box((-w / 2 + .39, -.45, .28), (.36, .46, .4), 'sheet', .03); box((-w / 2 + .39, -.45, .5), (.38, .48, .04), 'mint', .01) # toilet
    box((.3, -.25, .84), (.5, .4, .14), 'sheet', .02); bx(.12, .48, -.34, -.14, .91, .915, 'mint'); cz(.9, 1.02, .012, 'steel', .3, -.09, seg=8); bx(.05, .55, -t - .02, -t, 1.2, 1.8, 'silver') # basin and mirror
def lamp_(x, y, z): cz(z, z + .02, .07, 'dark', x, y, seg=12); cz(z + .02, z + .25, .01, 'steel', x, y, seg=6); cz(z + .24, z + .4, .1, 'lens_w', x, y, r2=.07, seg=12)
def plant_(x=0, y=0, s=1):
    cz(0, .3 * s, .13 * s, 'white', x, y, r2=.16 * s, seg=12); cz(.28 * s, .3 * s, .14 * s, 'soil', x, y, seg=12)
    for i in range(9): a = i * 2.4; r = (.12 + .02 * i) * s; box((x + r * math.cos(a), y + r * math.sin(a), (.5 + .06 * i) * s), (.2 * s, .2 * s, .12 * s), 'leafg'); cyl((x, y, .28 * s), (x + r * math.cos(a), y + r * math.sin(a), (.47 + .06 * i) * s), .012 * s, 'leafg', seg=5)

@F('cabin_officer', 6500, .03)
def cabin_officer():
    """4.2 m wide, 6.7 m deep. The door is at x = +1.35 in the back wall."""
    with at(-1.2, -.03): wet_()
    with at(-1.0, -2.2, rz=0): wardrobe_(1.5)
    with at(1.2, -6.65, rz=180): bed_(1.25, 2.05)
    with at(.35, -6.62, rz=180): bx(-.2, .2, -.4, 0, 0, .5, 'oak'); lamp_(0, -.2, .5)
    with at(-2.07, -4.55, rz=90): desk_(1.6); monitor(-.2)
    with at(-1.15, -4.6, rz=-70): desk_chair()
    with at(-.95, -6.62, rz=180): sofa_(1.7)
    with at(2.07, -3.1, rz=-90): bx(-.6, .6, -.4, 0, 0, .8, 'oak'); bx(-.5, .5, -.12, -.08, .95, 1.5, 'dark'); bx(-.48, .48, -.125, -.12, .97, 1.48, 'screen'); bx(-.1, .1, -.16, -.04, .8, .95, 'dark')
    bx(-1.7, .2, -5.7, -5.15, .001, .012, 'plaid')
    with at(2.07, -1.55, rz=-90): bx(-.3, .3, -.3, 0, 1.55, 2.1, 'suit'); bx(-.3, .3, -.02, 0, 0, 1.56, 'oak'); [bx(x - .015, x + .015, -.05, 0, 1.5, 1.53, 'steel') for x in (-.4, .4)]; bx(-.75, .75, -.03, 0, 1.5, 1.53, 'oak') # lifejacket locker by the door
    with at(-1.35, -2.1): bx(-.35, .35, -.02, .0, 1.3, 1.31, 'oak')
@F('cabin_crew', 5000, .03)
def cabin_crew():
    """3.2 m wide, 6.7 m deep. The door is at x = +1.0 in the back wall."""
    with at(-.72, -.03): wet_(1.66, 2.0)
    with at(-1.0, -2.1): wardrobe_(1.1)
    with at(.95, -6.65, rz=180): bed_(1.0, 2.05)
    with at(-1.57, -5.3, rz=90): desk_(1.3); monitor(-.1)
    with at(-.65, -5.35, rz=-80): desk_chair()
    with at(1.57, -3.55, rz=-90): sofa_(1.6)
    with at(1.57, -1.45, rz=-90): bx(-.3, .3, -.3, 0, 1.55, 2.1, 'suit'); bx(-.3, .3, -.02, 0, 0, 1.56, 'oak')
    bx(-.9, .3, -4.4, -2.9, .001, .012, 'blanket')
@F('double_bed', 1200)
def double_bed():
    bed_(1.8, 2.1, 'plaid', 2)
    for s in (-1, 1): bx(s * 1.2 - .24, s * 1.2 + .24, -.42, 0, 0, .5, 'walnut'); lamp_(s * 1.2, -.2, .5)
@F('wardrobe')
def wardrobe():
    [(bx(x - .6, x + .6, -.62, 0, 0, 2.15, 'walnut'), [bx(x + k - .28, x + k + .28, -.635, -.62, .08, 2.1, 'oak') for k in (-.29, .29)], [bx(x + k - .008, x + k + .008, -.66, -.635, 1.0, 1.25, 'steel') for k in (-.05, .05)]) for x in (-.6, .6)]
@F('wet_unit', 1500)
def wet_unit(): wet_(1.9, 2.4)
@F('sofa')
def sofa(): sofa_(2.4, 'sofab')
@F('settee')
def settee(): sofa_(3.0, 'sofa')
@F('armchair')
def armchair(): sofa_(.95, 'sofab')
@F('coffee_table')
def coffee_table(): low_table(1.2, .6); bx(-.3, .0, -.1, .12, .44, .46, 'sheet'); cz(.44, .52, .04, 'cblue', .3, .05, seg=10)
@F('office_desk', 1800)
def office_desk():
    with at(0, .0): desk_(1.8, .8, 'walnut'); monitor(-.25, -.25); bx(.35, .6, -.6, -.25, .75, .8, 'sheet'); lamp_(.7, -.15, .75)
    with at(-.1, -1.15, rz=175): desk_chair()
@F('small_desk', 1500)
def small_desk():
    desk_(1.4, .7); monitor(-.1)
    with at(-.1, -1.05, rz=170): desk_chair()
@F('meeting_table', 3000)
def meeting_table():
    bx(-1.5, 1.5, -.55, .55, .71, .75, 'walnut'); [bx(x - .06, x + .06, -.35, .35, 0, .71, 'dark') for x in (-1.0, 1.0)]; [bx(-.9 + .9 * i - .13, -.9 + .9 * i + .13, s * .33 - .09, s * .33 + .09, .751, .757, 'sheet') for i in range(3) for s in (-1, 1)]
    for i in range(3):
        for s in (-1, 1):
            with at(-1.0 + 1.0 * i, s * .85, rz=0 if s > 0 else 180): chair_('seatb', True)
@F('mess_table', 2600)
def mess_table():
    """Six places. The chairs are chained to the deck in rough sea."""
    bx(-1.05, 1.05, -.45, .45, .71, .75, 'oak'); [cz(0, .71, .05, 'steel', x, 0, seg=10) for x in (-.65, .65)]; [bx(-1.05, 1.05, s * .45 - .01, s * .45 + .01, .72, .775, 'oak') for s in (-1, 1)]; box((0, 0, .8), (.16, .1, .1), 'cred'); cz(.75, .93, .035, 'glass', .2, 0, seg=8)
    for i in range(3):
        for s in (-1, 1):
            with at(-.68 + .68 * i, s * .72, rz=0 if s > 0 else 180): chair_('seatr')
            cz(.752, .765, .11, 'sheet', -.68 + .68 * i, s * .24, seg=14)
@F('officers_table', 3200)
def officers_table():
    bx(-1.35, 1.35, -.6, .6, .7, .76, 'sheet'); [bx(-1.35, 1.35, s * .6 - .01, s * .6 + .01, .5, .72, 'sheet') for s in (-1, 1)]; [cz(0, .7, .06, 'walnut', x, 0, seg=10) for x in (-.8, .8)]; cz(.76, .95, .05, 'cblue', 0, 0, seg=10); [box((.05 * math.cos(a), .05 * math.sin(a), .98), (.07, .07, .08), 'cred') for a in (0, 2, 4)]
    for i in range(3):
        for s in (-1, 1):
            with at(-.9 + .9 * i, s * .88, rz=0 if s > 0 else 180): chair_('seatb', True)
            cz(.762, .775, .13, 'tile', -.9 + .9 * i, s * .36, seg=14)
@F('buffet', 2400)
def buffet():
    """Self-service counter with warm and cold trays under a glass guard."""
    bx(-1.8, 1.8, -.75, 0, 0, .88, 'stainless'); bx(-1.8, 1.8, -1.0, -.78, .84, .87, 'steel'); [bx(-1.5 + 1.0 * i - .03, -1.5 + 1.0 * i + .03, -.95, -.75, .7, .84, 'steel') for i in range(4)]
    for i, m in enumerate(('food', 'leaf', 'cyellow', 'cred', 'sheet')): x = -1.4 + .7 * i; bx(x - .28, x + .28, -.62, -.2, .881, .89, 'dark'); bx(x - .25, x + .25, -.59, -.23, .889, .93, m)
    [cz(.88, 1.35, .015, 'steel', x, -.6, seg=8) for x in (-1.7, 0, 1.7)]; bx(-1.8, 1.8, -.72, -.4, 1.35, 1.37, 'mint'); bx(-1.75, 1.75, -.5, -.42, 1.3, 1.34, 'lens_w')
@F('tea_station', 1800)
def tea_station():
    bx(-1.1, 1.1, -.6, 0, 0, .9, 'oak'); bx(-1.12, 1.12, -.62, 0, .9, .94, 'dark'); [bx(-1.08 + .73 * i, -.38 + .73 * i, -.615, -.6, .05, .86, 'sheet') for i in range(3)]; bx(.45, .95, -.5, -.12, .935, .945, 'steel'); cz(.94, 1.15, .012, 'steel', .7, -.08, seg=8)
    bx(-.95, -.6, -.45, -.08, .94, 1.36, 'dark'); bx(-.9, -.65, -.455, -.45, 1.2, 1.32, 'screen'); bx(-.45, -.15, -.4, -.12, .94, 1.12, 'steel'); [cz(.94, 1.03, .035, m, .1 + .09 * i, -.3, seg=8) for i, m in enumerate(('cred', 'cblue', 'cyellow'))]; bx(-1.1, 1.1, -.32, 0, 1.55, 2.1, 'oak'); [bx(-1.08 + .73 * i, -.38 + .73 * i, -.335, -.32, 1.58, 2.07, 'sheet') for i in range(3)]
@F('galley_bench', 1600)
def galley_bench():
    """Stainless work table with a sink and a raised edge."""
    bx(-1.2, 1.2, -.7, 0, .84, .9, 'stainless'); legs(-1.12, 1.12, -.62, -.08, .84, .025); bx(-1.15, 1.15, -.65, -.05, .28, .31, 'steel'); bx(.35, .95, -.55, -.15, .895, .902, 'dark'); pipe([(.65, -.06, .9), (.65, -.06, 1.2), (.65, -.3, 1.2), (.65, -.3, 1.1)], .014, 'steel', .05, 8); bx(-1.2, 1.2, -.02, 0, .9, 1.1, 'stainless'); bx(-.85, -.35, -.5, -.2, .9, .925, 'oak'); [ball((-.5 + .12 * i, -.35, .955), .05, 'cred' if i else 'leafg', 10) for i in range(2)]; bx(-1.0, -.4, -.5, -.1, .31, .55, 'cblue'); bx(-.2, .3, -.5, -.1, .31, .5, 'white')
@F('galley_hood', 900)
def galley_hood(): # hangs over the range, its lower edge at z = 0
    prism([(0, 0), (-1.15, 0), (-1.15, .18), (-.75, .55), (0, .55)], -1.7, 1.7, 'stainless', 'x'); [bx(-1.6 + .54 * i, -1.1 + .54 * i, -1.05, -.1, -.004, .004, 'steel') for i in range(6)]; [bx(x - .4, x + .4, -.6, -.5, -.02, 0, 'lens_w') for x in (-.8, .8)]
@F('store_rack', 1800)
def store_rack():
    """Shelves with boxes. A bar in front of each shelf keeps them in place at sea."""
    legs(-.97, .97, -.52, -.03, 2.0, .02, 'galv'); k = 0; col = ('card', 'cblue', 'white', 'card', 'cgreen', 'card', 'cyellow')
    for z in (.12, .72, 1.32):
        bx(-1.0, 1.0, -.55, 0, z, z + .03, 'galv'); cx(-1.0, 1.0, .01, 'steel', y=-.55, z=z + .2, seg=6); x = -.93
        for w in (.42, .36, .5, .44) if z != .72 else (.5, .3, .42, .5): bx(x, x + w, -.48, -.06, z + .03, z + .03 + (.3 + .07 * (k * 3 % 4)), col[k % 7]); x += w + .04; k += 1
@F('cold_rack', 1500)
def cold_rack():
    legs(-.97, .97, -.52, -.03, 1.9, .02, 'galv'); k = 0
    for z in (.15, .7, 1.25):
        bx(-1.0, 1.0, -.55, 0, z, z + .03, 'galv'); cx(-1.0, 1.0, .01, 'steel', y=-.55, z=z + .18, seg=6)
        for i in range(4): m = ('cblue', 'white', 'cgreen', 'cred')[(i + k) % 4]; bx(-.94 + .48 * i, -.52 + .48 * i, -.5, -.05, z + .03, z + .2, m); [box((-.84 + .48 * i + .11 * j, -.28, z + .23), (.1, .32, .09), ('leafg', 'food', 'sheet')[(i + k) % 3]) for j in range(3)]
        k += 1
@F('hospital_bed', 1300)
def hospital_bed():
    bx(-.48, .48, -2.1, -.05, .5, .56, 'white'); bx(-.45, .45, -2.07, -.75, .56, .68, 'sheet'); prism([(-.75, .56), (-.75, .68), (-.1, .92), (-.05, .8)], -.45, .45, 'sheet', 'x'); box((0, -.32, .92), (.55, .3, .09), 'sheet'); bx(-.46, .46, -2.06, -1.0, .68, .7, 'mint'); legs(-.42, .42, -2.0, -.12, .5, .025, 'white'); [pipe([(s * .5, -1.7, .56), (s * .5, -1.7, .92), (s * .5, -.9, .92), (s * .5, -.9, .56)], .014, 'steel', .05, 6) for s in (-1, 1)]; cz(0, 2.0, .013, 'steel', .75, -.2, seg=8); bx(.6, .9, -.22, -.18, 1.98, 2.0, 'steel'); bx(.68, .82, -.24, -.16, 1.65, 1.92, 'glass')
@F('medical_cabinet', 1300)
def medical_cabinet():
    bx(-.9, .9, -.5, 0, 0, .9, 'white'); bx(-.92, .92, -.52, 0, .9, .93, 'mint'); [bx(-.88 + .6 * i, -.32 + .6 * i, -.515, -.5, .05, .86, 'sheet') for i in range(3)]; bx(-.9, .9, -.32, 0, 1.4, 2.1, 'white'); [bx(-.88 + .6 * i, -.32 + .6 * i, -.325, -.32, 1.44, 2.06, 'mint') for i in range(3)]; bx(-.12, .12, -.335, -.325, 1.7, 1.78, 'cred'); bx(-.04, .04, -.335, -.325, 1.62, 1.86, 'cred'); box((.5, -.25, 1.03), (.36, .26, .2), 'cgreen'); bx(-.6, -.1, -.4, -.12, .93, .95, 'steel')
@F('lockers', 1200)
def lockers(): [(bx(-.9 + .45 * i, -.47 + .45 * i, -.5, 0, .1, 1.95, 'lblue'), bx(-.88 + .45 * i, -.49 + .45 * i, -.512, -.5, .14, 1.91, 'sheet' if i % 2 else 'lblue'), bx(-.56 + .45 * i, -.54 + .45 * i, -.53, -.512, 1.0, 1.12, 'steel'), [bx(-.8 + .45 * i, -.57 + .45 * i, -.514, -.512, 1.7 + .05 * k, 1.715 + .05 * k, 'dark') for k in range(3)]) for i in range(4)]; bx(-.9, .9, -.48, 0, 0, .1, 'dark')
@F('bench')
def bench(): [bx(-.8, .8, -.36 + .12 * i, -.26 + .12 * i, .42, .45, 'oak') for i in range(3)]; legs(-.7, .7, -.32, -.04, .42, .02)
@F('treadmill')
def treadmill(): bx(-.4, .4, -1.9, 0, .05, .2, 'dark'); bx(-.27, .27, -1.85, -.35, .2, .21, 'rubber'); [cyl((s * .37, -.25, .2), (s * .37, -.12, 1.25), .03, 'steel', seg=8) for s in (-1, 1)]; [cyl((s * .37, -.12, 1.0), (s * .37, -.75, .95), .022, 'steel', seg=8) for s in (-1, 1)]; bx(-.4, .4, -.2, -.06, 1.2, 1.45, 'dark'); bx(-.2, .2, -.206, -.2, 1.25, 1.42, 'screen')
@F('exercise_bike')
def exercise_bike(): bx(-.25, .25, -.15, -.08, 0, .06, 'dark'); bx(-.25, .25, -1.05, -.98, 0, .06, 'dark'); bx(-.04, .04, -1.0, -.1, .06, .16, 'cred'); cx(-.04, .04, .24, 'dark', y=-.3, z=.45, seg=18); cyl((0, -.8, .15), (0, -.88, .85), .035, 'cred', seg=8); box((0, -.9, .9), (.2, .28, .08), 'rubber'); cyl((0, -.4, .13), (0, -.22, 1.1), .035, 'cred', seg=8); pipe([(-.22, -.45, 1.15), (-.22, -.2, 1.12), (.22, -.2, 1.12), (.22, -.45, 1.15)], .016, 'rubber', .05, 8); bx(-.1, .1, -.22, -.18, 1.15, 1.3, 'screen')
@F('weights', 1600)
def weights():
    [bx(s * .65 - .03, s * .65 + .03, -.5, -.02, 0, .06, 'dark') for s in (-1, 1)]; [bx(s * .65 - .025, s * .65 + .025, -.1, -.04, 0, 1.3, 'dark') for s in (-1, 1)]; cx(-1.0, 1.0, .014, 'steel', y=-.16, z=1.2, seg=8); [cx(s * .8 - .03, s * .8 + .03, .2, 'cred', y=-.16, z=1.2, seg=18) for s in (-1, 1)]; [cx(s * .87 - .02, s * .87 + .02, .13, 'dark', y=-.16, z=1.2, seg=16) for s in (-1, 1)]
    [bx(s * .65 - .025, s * .65 + .025, -.19, -.09, 1.165, 1.19, 'dark') for s in (-1, 1)]; [bx(-.65, .65, -.4, -.05, z, z + .04, 'dark') for z in (.35, .7)]; [(cx(-.55 + .27 * i - .09, -.55 + .27 * i + .09, .014, 'steel', y=-.24, z=z + .1, seg=6), [cx(-.55 + .27 * i + s * .08 - .03, -.55 + .27 * i + s * .08 + .03, .06, 'rubber', y=-.24, z=z + .1, seg=10) for s in (-1, 1)]) for i in range(5) for z in (.35, .7)]
    bx(-.17, .17, -1.75, -.55, .42, .5, 'seatr'); legs(-.12, .12, -1.65, -.65, .42, .02)
@F('table_tennis')
def table_tennis(): bx(-1.37, 1.37, -.76, .76, .73, .76, 'mat'); bx(-1.37, 1.37, -.01, .01, .7601, .762, 'white'); [bx(-1.37, 1.37, s * .75 - .012, s * .75 + .012, .7601, .762, 'white') for s in (-1, 1)]; [bx(s * 1.355 - .012, s * 1.355 + .012, -.76, .76, .7601, .762, 'white') for s in (-1, 1)]; bx(-.006, .006, -.85, .85, .76, .91, 'gplastic'); legs(-1.0, 1.0, -.6, .6, .73, .025, 'dark'); cz(.76, .775, .08, 'cred', .9, .3, seg=12)
@F('tv_unit')
def tv_unit(): bx(-1.1, 1.1, -.42, 0, 0, .5, 'walnut'); [bx(-1.08 + .73 * i, -.37 + .73 * i, -.43, -.42, .05, .46, 'oak') for i in range(3)]; bx(-.75, .75, -.14, -.08, .62, 1.5, 'dark'); bx(-.73, .73, -.145, -.14, .64, 1.48, 'screen'); bx(-.15, .15, -.2, -.06, .5, .62, 'dark')
@F('bookshelf', 2200)
def bookshelf():
    bx(-.6, .6, -.32, -.3, 0, .0 + .02, 'walnut'); [bx(s * .59 - .015, s * .59 + .015, -.32, 0, 0, 2.0, 'walnut') for s in (-1, 1)]; bx(-.6, .6, -.02, 0, 0, 2.0, 'walnut'); [bx(-.6, .6, -.32, 0, z, z + .025, 'walnut') for z in (.05, .45, .85, 1.25, 1.65, 1.98)]
    for r, z in enumerate((.075, .475, .875, 1.275)):
        x = -.56
        for k in range(9): w = .07 + .02 * ((k * 5 + r) % 4); bx(x, x + w, -.25, -.05, z, z + .22 + .03 * ((k * 7 + r) % 4), ('cblue', 'cred', 'sheet', 'cgreen', 'dark', 'cyellow', 'walnut')[(k * 3 + r) % 7]); x += w + .02
@F('fire_desk', 2000)
def fire_desk():
    """Fire control station: panels, stops for fans and fuel, and the fire control plan on the wall."""
    bx(-1.4, 1.4, -.7, 0, 0, .8, 'lgrey'); bx(-1.42, 1.42, -.72, 0, .8, .84, 'dark'); prism([(-.3, .84), (0, .84), (0, 1.2), (-.12, 1.2)], -1.4, 1.4, 'lgrey', 'x')
    for i in range(8): x = -1.2 + .24 * i; cy(-.26, -.2, .03, 'cred' if i < 5 else 'cyellow', x, 1.0, seg=10)
    bx(.75, 1.3, -.22, -.17, .92, 1.14, 'screen'); bx(-1.3, .3, -.03, .06, 1.4, 2.1, 'white'); bx(-1.25, .25, -.035, -.03, 1.62, 1.86, 'cred'); [bx(-1.2 + .3 * i, -1.0 + .3 * i, -.038, -.034, 1.66, 1.82, 'cyellow') for i in range(5)]; bx(.45, 1.35, -.12, .06, 1.4, 2.0, 'cred')
@F('ironing')
def ironing(): prism([(-.7, -.2), (.5, -.2), (.75, -.05), (.75, .05), (.5, .2), (-.7, .2)], .88, .92, 'mint', 'z'); cyl((-.4, 0, 0), (.4, 0, .88), .015, 'steel', seg=8); cyl((.4, 0, 0), (-.4, 0, .88), .015, 'steel', seg=8); box((-.45, 0, .98), (.22, .11, .1), 'cblue')
@F('work_bench', 2200)
def work_bench():
    bx(-1.5, 1.5, -.75, 0, .82, .9, 'walnut'); legs(-1.42, 1.42, -.68, -.07, .82, .035, 'dgreen'); bx(.5, 1.45, -.7, -.05, .25, .8, 'dgreen'); [bx(.54, 1.41, -.715, -.7, .3 + .16 * i, .43 + .16 * i, 'grey') for i in range(3)]; bx(-1.5, 1.5, -.03, 0, .88, 1.9, 'lgrey')
    bx(-1.15, -.95, -.72, -.42, .9, .95, 'castblue'); bx(-1.17, -.93, -.85, -.72, .95, 1.06, 'castblue'); bx(-1.17, -.93, -.6, -.45, .95, 1.06, 'castblue'); cy(-1.0, -.85, .015, 'steel', -1.05, .98, seg=8) # vice
    for i in range(12): x = -1.3 + .23 * i; bx(x - .015, x + .015, -.05, -.03, 1.25 + .02 * (i % 4), 1.7, 'steel'); bx(x - .035, x + .035, -.055, -.03, 1.62, 1.72, ('cred', 'steel', 'cblue')[i % 3])
@F('lathe_machine', 2200)
def lathe_machine():
    bx(-1.1, 1.1, -.55, -.1, 0, .55, 'castgreen'); bx(-1.0, 1.0, -.6, -.05, .55, .72, 'castdark'); bx(-1.1, -.45, -.62, -.04, .72, 1.25, 'castgreen'); cx(-.45, -.36, .15, 'steel', y=-.33, z=1.02, seg=18); cx(-.36, .5, .035, 'machined', y=-.33, z=1.02, seg=12); bx(.5, .8, -.48, -.18, .72, 1.12, 'castgreen'); cx(.42, .5, .04, 'steel', y=-.33, z=1.02, seg=10); bx(-.05, .25, -.68, -.1, .72, .85, 'castgreen'); bx(.05, .15, -.5, -.4, .85, 1.0, 'steel'); cy(-.72, -.68, .09, 'steel', .1, .72, seg=14); bx(-1.0, 1.0, -.02, .0, .7, 1.4, 'lgrey')
@F('drill_press')
def drill_press(): bx(-.25, .25, -.65, -.05, 0, .1, 'castgreen'); cz(.1, 1.8, .06, 'steel', 0, -.15, seg=12); bx(-.22, .22, -.6, -.12, .85, .9, 'castdark'); bx(-.16, .16, -.6, -.02, 1.4, 1.75, 'castgreen'); cz(1.15, 1.4, .035, 'steel', 0, -.42, seg=10); cz(1.0, 1.15, .012, 'machined', 0, -.42, seg=8); [cyl((.16, -.42, 1.5), (.18 + .02, -.42 + .22 * math.cos(a), 1.5 + .22 * math.sin(a)), .01, 'steel', seg=6) for a in (0, 2.1, 4.2)]; cz(1.75, 1.95, .1, 'blue', 0, -.12, seg=14)
@F('gas_rack', 2200)
def gas_rack():
    """Oxygen and acetylene for welding, chained and apart from each other."""
    for x, m, n in ((-.8, 'cblue', 3), (.8, 'cred', 3)):
        for i in range(n): c = x - .3 + .3 * i; lathe([(0, 0), (0, .115), (1.25, .115), (1.4, .05), (1.4, 0)], m, (c, -.2, .05), 'z', 16, ch=0); cz(1.45, 1.6, .045, 'brass' if i else 'dark', c, -.2, seg=8)
        [bx(x - .5, x + .5, -.35, -.33, z, z + .03, 'steel') for z in (.5, 1.1)]; bx(x - .5, x + .5, -.02, 0, 0, 1.3, 'galv'); bx(x - .5, x + .5, -.36, 0, 0, .05, 'galv'); [bx(x + s * .49 - .01, x + s * .49 + .01, -.35, 0, z, z + .03, 'steel') for s in (-1, 1) for z in (.5, 1.1)]
    bx(-.03, .03, -.5, 0, 0, 1.7, 'galv')
@F('paint_rack', 1800)
def paint_rack():
    legs(-.97, .97, -.42, -.03, 1.9, .02, 'galv'); k = 0
    for z in (.1, .65, 1.2):
        bx(-1.0, 1.0, -.45, 0, z, z + .03, 'galv'); cx(-1.0, 1.0, .01, 'steel', y=-.45, z=z + .18, seg=6)
        for i in range(6): cz(z + .03, z + .32, .13, 'steel', -.82 + .33 * i, -.23, seg=12); cz(z + .1, z + .26, .133, ('cred', 'cgreen', 'cblue', 'cyellow', 'sheet', 'suit')[(i + k) % 6], -.82 + .33 * i, -.23, seg=12)
        k += 2
@F('garbage_bins', 1800)
def garbage_bins():
    """Four wheeled bins in a row, one colour for every kind of garbage."""
    for i, m in enumerate(('cblue', 'cgreen', 'cyellow', 'cred')):
        x = -1.05 + .7 * i; box((x, -.4, .55), (.56, .62, .9), m, .05); box((x, -.42, 1.04), (.62, .7, .08), m, .03); bx(x - .24, x + .24, -.04, -.01, .93, .97, 'dark'); [bx(x + s * .22 - .02, x + s * .22 + .02, -.11, -.01, .93, .97, 'dark') for s in (-1, 1)]; bx(x - .16, x + .16, -.722, -.712, .55, .8, 'sheet')
        [cx(x + s * .25 - .03, x + s * .25 + .03, .1, 'dark', y=-.16, z=.1, seg=14) for s in (-1, 1)]
@F('garbage_press', 1500)
def garbage_press():
    """A press that makes plastic and cans small, with a finished bale beside it."""
    bx(-.55, .55, -.8, 0, .08, 1.15, 'cgreen'); bx(-.5, .5, -.82, -.8, .2, 1.05, 'sheet'); bx(-.5, -.44, -.7, -.1, 1.15, 2.1, 'galv'); bx(.44, .5, -.7, -.1, 1.15, 2.1, 'galv'); bx(-.55, .55, -.72, -.08, 2.0, 2.16, 'cgreen')
    cz(1.35, 2.35, .09, 'steel', 0, -.4, seg=14); bx(-.4, .4, -.7, -.1, 1.28, 1.38, 'dark'); box((.42, -.86, 1.0), (.16, .08, .24), 'cyellow', .01); legs(-.48, .48, -.72, -.08, .08, .04, 'dark')
    box((1.05, -.4, .3), (.7, .6, .55), 'cblue', .04); [bx(1.05 + d - .02, 1.05 + d + .02, -.72, -.08, .0, .585, 'dark') for d in (-.2, .2)]
@F('stairs', 2600)
def stairs():
    """Two flights up one deck of 4 m, turning on a landing. It climbs away from the front and comes back. 2.7 m wide, 5 m deep."""
    n, rise = 10, .2
    for i in range(n): bx(-1.3, -.1, -4.9 + .28 * i, -4.6 + .28 * i, .2 * i + .16, .2 * (i + 1), 'lblue')
    bx(-1.35, 1.35, -2.1, -.75, 1.94, 2.0, 'lblue')
    for i in range(n): bx(.1, 1.3, -2.4 - .28 * i, -2.1 - .28 * i, 2.0 + .2 * i + .16, 2.0 + .2 * (i + 1), 'lblue')
    for x, s in ((-1.32, 1), (-.08, 1), (.08, -1), (1.32, -1)):
        z0, z1 = (0, 2.0) if s > 0 else (4.0, 2.0); y0, y1 = (-4.9, -2.1); a, b = V((x, y0, z0)), V((x, y1, z1)); sweep([a + V((0, 0, .02)), b + V((0, 0, .02))], rect(.22, .03), 'steel', up=(0, 0, 1)); cyl(a + V((0, 0, .95)), b + V((0, 0, .95)), .022, 'yellow', seg=8); [cyl(a.lerp(b, k / 4), a.lerp(b, k / 4) + V((0, 0, .95)), .014, 'yellow', seg=6) for k in range(5)]
    [bx(x - .04, x + .04, -.85, -.78, 0, 1.94, 'steel') for x in (-1.25, 1.25)]
@F('plant', 700)
def plant(): plant_(0, -.3, 1.2)
@F('notice_board', 300)
def notice_board(): bx(-.6, .6, -.03, 0, 1.2, 2.0, 'oak'); bx(-.56, .56, -.035, -.03, 1.24, 1.96, 'felt'); [bx(-.5 + .36 * i, -.22 + .36 * i, -.04, -.035, 1.32 + .1 * (i % 2), 1.72 + .1 * (i % 2), 'sheet') for i in range(3)]
@F('games_table', 1800)
def games_table():
    cz(.7, .75, .6, 'walnut', seg=20); cz(.75, .756, .52, 'felt', seg=20); cz(0, .7, .06, 'dark', seg=8)
    for a in (0, 90, 180, 270):
        with at(rz=a):
            with at(0, .85): chair_('seatr')
    [bx(-.2 + .12 * i, -.12 + .12 * i, -.2 + .05 * i, -.08 + .05 * i, .757, .76, 'sheet') for i in range(4)]
