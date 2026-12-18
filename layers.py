"""Prepare the painted backdrop and a cutout for the sculpted cypress."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

image = Image.open('public/night.jpg').convert('RGB').resize((2880,2280),Image.Resampling.LANCZOS)
tree = [(219,945),(193,902),(162,876),(146,830),(149,779),(171,731),(190,693),
        (187,648),(173,602),(175,520),(187,479),(182,400),(175,345),(179,297),
        (193,352),(210,399),(210,322),(215,298),(222,295),(230,261),(217,228),
        (218,182),(214,159),(220,89),(235,54),(235,37),(245,78),(249,111),
        (241,148),(237,199),(239,238),(261,285),(272,350),(278,412),(285,387),
        (292,481),(303,546),(308,607),(320,557),(326,641),(350,708),(335,645),
        (338,602),(357,550),(353,604),(374,629),(402,645),(452,712),(459,773),
        (475,759),(516,736),(477,775),(478,806),(491,826),(545,872),(558,903),
        (553,950),(219,950)]
def mask(path):
    result=Image.new('L',image.size)
    ImageDraw.Draw(result).polygon([(round(x*2.4),round(y*2.4)) for x,y in path],fill=255)
    return result

alpha = mask(tree)
alpha.filter(ImageFilter.GaussianBlur(1.7)).save('public/cypress.png')
plate=np.array(image)
# Extend neighbouring brushwork into areas revealed by camera parallax.
for path,margin in [(tree,25), ([(666,763),(676,584),(697,762),(727,821),(591,834),(600,764)],7)]:
    cut=mask(path).filter(ImageFilter.MaxFilter(margin))
    blend=np.array(cut.filter(ImageFilter.GaussianBlur(5)),dtype=np.float32)/255
    for i,row in enumerate(np.array(cut)):
        active=np.flatnonzero(row)
        if not len(active): continue
        l,r=active[0],active[-1]
        t=np.arange(max(0,l-12),min(r+13,len(row)))
        w=np.clip((t-l)/(r-l+1),0,1)
        a=plate[i,np.clip(2*l-t-9,20,len(row)-1)]
        b=plate[i,np.clip(2*r-t+9,0,len(row)-1)]
        k=np.clip((w-.29)*2.4,0,1)
        paint=a*(1-k[:,None])+b*k[:,None]
        if i>685*2.4 and l<460:
            paint=plate[i,np.minimum(2820,1440+t)]
        amount=blend[i,t,None]
        plate[i,t]=paint*amount+plate[i,t]*(1-amount)
# Remove the painted lights under the free-standing stars to avoid double images.
for x,y,r in [(129,44,52),(279,34,27),(414,38,39),(496,64,32),(735,84,57),
              (286,167,41),(847,222,53),(390,311,28),(56,429,24),(159,454,34),
              (424,505,79),(1085,161,130)]:
    x,y,r=round(x*2.4),round(y*2.4),round(r*2.4)
    l,t=max(0,x-2*r),max(0,y-2*r)
    part=plate[t:y+2*r,l:x+2*r]
    j,i=np.indices(part.shape[:2])
    d=np.hypot(i+l-x,j+t-y)/r
    blend=np.clip((1.28-d)*2.35,0,1)[...,None]
    patch=plate[450+j%510,1050+i%630]*[.46,.65,1.]
    part[:]=part*(1-blend)+patch*blend
Image.fromarray(plate).save('public/valley.jpg',quality=92)
