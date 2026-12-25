"""Generate unseen layouts in four strata independently of matcher code."""
from fixtures import out,root,text,teal,gray,canvas,pdfium,Image,io,json,random
import numpy as np
from reportlab.lib.utils import ImageReader
import sys
tuning='--development' in sys.argv
rng=random.Random(35042 if tuning else 451198)
if not tuning:
    print("Evaluation set, 20 new layouts")
labels=['Driver name','Owner name','Start date','Postal code','Child name','Address','Guardian name','Telephone','City','Email','School','Vehicle model','Signature','Business name','Contact','Date']
truth=[]
pages=canvas.Canvas(str(out/'heldout.pdf'),pagesize=(612,792),invariant=1)
for i in range(20):
    kind=['underline','columns','boxes','noisy'][i//5]
    memory=io.BytesIO()
    c=canvas.Canvas(memory,pagesize=(612,792),invariant=1)
    text(c,37,66,'Record '+str(i+1).zfill(2)+'    /    Registration',21,True,teal)
    text(c,37,94,'Please use block letters',13,False,gray)
    c.setLineWidth(1.2)
    c.line(36,680,580,680)
    items=[]
    for j,label in enumerate(rng.sample(labels,6+(i%3))):
        if kind=='columns':
            x=38+278*(j%2)+rng.randrange(0,12);y=185+(j//2)*125+rng.randrange(12)
            if not tuning:y+=rng.randrange(-18,28)
            w=rng.randint(178,235)
        else:
            x=rng.randint(38,115);y=164+j*76+rng.randrange(9);w=rng.randint(174,415)
            if not tuning:
                y+=rng.randrange(-11,19)
                w+=rng.randrange(-28,22)
        h=rng.randint(22,31) if kind=='boxes' else 22
        text(c,x,y-(8 if tuning else rng.randint(6,18)),label,rng.choice([13,14,15]),bool(rng.randrange(2)))
        if kind=='boxes':c.rect(x,792-y-h,w,h)
        else:c.line(x,792-y-h,x+w,792-y-h)
        items.append(dict(x=x,y=y,w=w,h=h,label=label))
    text(c,40,750,'Page '+str(i+1),12,False,gray)
    c.showPage();c.save()
    doc=pdfium.PdfDocument(memory.getvalue())
    im=doc[0].render(scale=2).to_pil()
    if kind=='noisy':
        a=np.asarray(im).astype(float)
        a+=np.random.default_rng((573 if tuning else 7713)+i).normal(-11,22,a.shape)
        im=Image.fromarray(a.clip(0,255).astype('uint8'))
        b=io.BytesIO();im.save(b,'JPEG',quality=54);b.seek(0)
        im=Image.open(b)
    pages.drawImage(ImageReader(im),0,0,612,792)
    pages.showPage()
    truth.append(dict(kind=kind,items=items))
pages.save()
(root/'qa/truth.json').write_text(json.dumps(truth,indent=2))
