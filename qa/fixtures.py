from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from pypdf import PdfReader,PdfWriter
from PIL import Image,ImageDraw,ImageFont
import random,io,json
root=Path(__file__).resolve().parents[1]
out=root/'android/app/src/androidTest/assets'
out.mkdir(exist_ok=True,parents=True)
navy=HexColor('#14364B')
teal=HexColor('#087B72')
gray=HexColor('#526D7B')
def text(c,x,y,s,size=14,b=False,col=navy):
    c.setFont('Helvetica-Bold' if b else 'Helvetica',size)
    c.setFillColor(col)
    c.drawString(x,792-y,s)
def header(c,title,sub,n):
    c.setFillColor(teal)
    c.roundRect(39,706,52,52,14,fill=1,stroke=0)
    text(c,52,70,'N',32,True,HexColor('#FFFFFF'))
    text(c,108,53,'NORTHWOOD  /  COMMUNITY SCHOOL',13,True,teal)
    text(c,108,83,title,26,True)
    text(c,40,118,sub,14,False,gray)
    c.setStrokeColor(teal)
    c.line(40,653,572,653)
    text(c,40,755,'NORTHWOOD   /   FAMILY SERVICES                                         2026 - 2027      /      '+str(n),11,True,gray)
def school():
    c=canvas.Canvas(str(out/'school.pdf'),pagesize=(612,792),invariant=1)
    header(c,'Field trip permission','Please complete both pages and return a signed copy to your teacher.',1)
    for y,label in [(175,'01    Student details'),(350,'02    Parent or guardian'),(521,'03    Consent')]:
        text(c,40,y,label,19,True,teal)
    for y,x,w,key,label in [(216,40,320,'child','Student name'),(216,380,190,'grade','Grade'),(292,40,530,'teacher','Class teacher'),(391,40,530,'guardian','Guardian name'),(467,40,275,'phone','Phone'),(467,335,235,'email','Email address'),(646,390,180,'date','Date')]:
        text(c,x,y-12,label,13,True,gray)
        c.acroForm.textfield(name=key,tooltip=label,x=x,y=792-y-33,width=w,height=33,fontSize=15,borderWidth=1,borderColor=HexColor('#9EB6BC'),fillColor=HexColor('#F4F9FA'),fieldFlags='required' if key in ['child','guardian','date'] else '')
    text(c,40,553,'I give permission for my child to attend the museum visit on May 12.',15)
    c.acroForm.checkbox(name='permission',tooltip='Permission',x=40,y=792-600,size=21,borderWidth=1)
    text(c,74,596,'I agree to the conditions on the second page.',15)
    text(c,40,634,'Guardian signature',13,True,gray)
    c.setStrokeColor(gray)
    c.line(40,112,345,112)
    c.showPage()
    header(c,'Travel & emergency details','School bus departure at 8:30 am. Return by 3:15 pm.',2)
    text(c,40,180,'04    Emergency contact',19,True,teal)
    for j,k in enumerate(['Contact name','Relationship','Contact number']):
        text(c,40,220+80*j,k,14,True)
        c.line(40,535-80*j,570,535-80*j)
    text(c,40,475,'Travel guidelines',18,True,teal)
    for j,s in enumerate(['Bring a packed lunch, a refillable water bottle and a jacket.','Stay with the assigned group during the museum tour.','Tell your teacher about any changes in travel arrangements.']):
        text(c,40,518+j*34,s,15)
    c.showPage();c.save()
school()
c=canvas.Canvas(str(out/'flat.pdf'),pagesize=(612,792),invariant=1)
header(c,'Vehicle inspection','Fleet services     /     Pre-trip checklist',1)
for i,l in enumerate(['Owner name','Driver name','Vehicle ID','Inspection date','Signature']):
    text(c,45,208+i*98,l,15,True)
    c.line(188,580-i*98,550,580-i*98)
c.showPage();c.save()
c=canvas.Canvas(str(out/'rot.pdf'),pagesize=(420,540),invariant=1)
for i in range(4):
    c.drawString(36,456,'Test page '+str(i+1))
    c.showPage()
c.save()
r=PdfReader(out/'rot.pdf')
w=PdfWriter()
for i,p in enumerate(r.pages):
    p.cropbox.lower_left=(20,30);p.cropbox.upper_right=(400,510);p.rotate(90*i);w.add_page(p)
w.write(out/'rot.pdf')
c=canvas.Canvas(str(out/'long.pdf'),pagesize=(320,460),invariant=1)
for i in range(100):
    c.drawString(30,390,'Synthetic page '+str(i+1));c.showPage()
c.save()
import pypdfium2 as pdfium
im=pdfium.PdfDocument(out/'flat.pdf')[0].render(scale=2).to_pil()
bg=Image.new('RGB',(1460,1830),'#526576')
bg.paste(im.rotate(-3,expand=True,fillcolor='#526576'),(75,65))
bg.save(out/'scan.jpg',quality=91)
(out/'bad.pdf').write_bytes(b'%PDF-1.7\ninvalid')
