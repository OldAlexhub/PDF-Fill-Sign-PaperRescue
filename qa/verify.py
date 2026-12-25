"""Read emulator results with independent pypdf/PDFium libraries on the workstation."""
from pathlib import Path
from pypdf import PdfReader
from pypdf.generic import StreamObject
import pypdfium2 as pdfium
import numpy as np
import json
p=Path(__file__).resolve().parents[1]/'.local/evidence'
def read(f):return PdfReader(p/(f+'.pdf'))
def pix(f,page=0):
    doc=pdfium.PdfDocument(p/(f+'.pdf'))
    doc.init_forms()
    return np.array(doc[page].render(scale=2,may_draw_forms=True).to_pil().convert('RGB'))
def ink(pix,x,y,w,h):
    rgb=pix[2*y:2*(y+h),2*x:2*(x+w)]
    return int((rgb.min(axis=-1)<160).sum())
def check():
    a=read('editable');b=read('second');f=read('flat')
    assert len(a.pages)==len(b.pages)==len(f.pages)==2
    assert a.get_fields()['child']['/V']=='Maya Ellis'
    assert a.get_fields()['permission']['/V']=='/Yes'
    assert not f.get_fields()
    assert b.get_fields()['child']['/V']=='Noah Ellis'
    assert b.get_fields()['guardian']['/V']=='Taylor Ellis'
    assert not b.trailer.get('/Prev')
    for generation,ids in b.xref.items():
        if generation:continue
        for n in ids:
            if not n:continue
            o=b.get_object(n)
            raw=str(o).encode()
            if isinstance(o,StreamObject):raw+=o.get_data()
            assert not any(s.encode(enc) in raw for s in ['Maya','Jordan Lee','taylor@example.org'] for enc in ['ascii','utf-16be'])
    assert ink(pix('flat'),45,642,220,36)>100
    assert ink(pix('second'),45,642,220,36)==0
    assert ink(pix('flat',1),40,598,302,60)>80
    assert ink(pix('editable'),44,220,128,23)>50
    assert len(read('compressed').pages)==1
    fields=read('widgets').get_fields()
    assert fields['vehicle']['/V']=='Truck' and fields['inspection']['/V']=='/Fail'
    assert fields['notes']['/V'].replace('\r\n','\n').replace('\r','\n')=='Line one\nLine two'
    assert fields['reference']['/V']=='REF'
    assert not read('widgetFlat').get_fields()
    assert len(read('combined').pages)==2
    for key in ['widgets','widgetFlat','combined']:
        rgb=pix(key).astype(float)[1080:1148,200:530]
        assert (rgb[:,:,2]-rgb[:,:,0]>50).sum()>150,key
    assert read('protected').decrypt('not-correct')==0
    assert read('protected').decrypt('qa-Only-023')!=0
    errors=[]
    for i in range(4):
        img=pix('rotation',i).astype(float)
        y,x=np.where((img[:,:,0]-img[:,:,2]>32)&(img[:,:,0]>230))
        errors.append(max(abs(x.min()/2-40),abs(y.min()/2-50),abs((x.max()+1)/2-205),abs((y.max()+1)/2-84)))
    assert max(errors)<=2,errors
    assert [p.extract_text().strip() for p in read('joined').pages]==['Test page 4','Test page 1','Test page 2','Test page 2']
    print('Field values, page counts, second recipient, visual marks, password, rotation, merge order passed. Edge error (pt)',errors)
if __name__=='__main__':check()
