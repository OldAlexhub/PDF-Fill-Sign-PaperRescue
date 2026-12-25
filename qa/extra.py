from fixtures import out, PdfReader, PdfWriter,canvas,Image,ImageDraw
from pypdf.generic import DictionaryObject,NameObject,NumberObject,ArrayObject,TextStringObject,DecodedStreamObject
from pypdf.constants import UserAccessPermissions
r=PdfReader(out/'school.pdf')
for name in ('restricted','xfa','signed','prepopulated'):
    w=PdfWriter(clone_from=r)
    form=w.root_object['/AcroForm']
    if name=='restricted':
        w.encrypt('reader','owner',permissions_flag=UserAccessPermissions.PRINT)
    if name=='xfa':
        xfa=DecodedStreamObject()
        xfa.set_data(b'<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"><template/></xdp:xdp>')
        form[NameObject('/XFA')]=w._add_object(xfa)
    if name=='signed':
        # Parser sentinel only. No certificate is created.
        sig=DictionaryObject({NameObject('/Type'):NameObject('/Sig'),NameObject('/ByteRange'):ArrayObject(map(NumberObject,[0,100,102,80]))})
        widget=DictionaryObject({NameObject('/FT'):NameObject('/Sig'),NameObject('/T'):TextStringObject('Signed'),NameObject('/V'):w._add_object(sig)})
        form['/Fields'].append(w._add_object(widget))
    if name=='prepopulated':w.update_page_form_field_values(w.pages[0],{'child':'Previous Name'})
    w.write(out/(name+'.pdf'))
im=Image.new('RGBA',(160,60),(0,0,0,0))
ImageDraw.Draw(im).ellipse((28,10,132,50),fill=(10,120,210,180))
im.save(out/'transparent.png')
c=canvas.Canvas(str(out/'choices.pdf'),pagesize=(612,792),invariant=1)
c.drawString(30,756,'Inspection record')
a=c.acroForm
a.choice(name='vehicle',x=32,y=600,width=180,height=35,options=['Sedan','Truck'],value='Sedan')
a.radio(name='inspection',value='Pass',x=32,y=550,selected=True)
a.radio(name='inspection',value='Fail',x=85,y=550,selected=False)
a.textfield(name='notes',x=32,y=400,width=380,height=105,fieldFlags='multiline')
a.textfield(name='reference',x=32,y=338,width=380,height=40,fieldFlags='readOnly',value='REF')
c.showPage()
c.save()
