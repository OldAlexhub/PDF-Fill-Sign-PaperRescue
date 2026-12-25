"""Exercise the optimized QA package with the synthetic gallery target."""
from qa.drive import *
def test():
    confirm()
    need('android.permission.INTERNET' not in adb('shell','dumpsys','package',QA),'Expected offline release installed')
    old=adb('shell','settings','get','global','airplane_mode_on')
    need(old in ('0','1'),'Unknown radio state')
    try:
        adb('shell','cmd','connectivity','airplane-mode','enable')
        need(adb('shell','settings','get','global','airplane_mode_on')=='1','Airplane mode did not start')
        home()
        click('Photos',1)
        item=next((b for text,b,pkg,rid in tree() if text.startswith('PaperRescue-Demo.jpg') and pkg in ['com.android.documentsui','com.google.android.documentsui']),None)
        need(item,'Run qa.capture first to create the gallery fixture')
        tap(item[0]+55,item[1]+100,1.7)
        need(any(t=='Page detected' and pkg==QA for t,_,pkg,_ in tree()),'No automatic correction')
        click('Adjust corners')
        click('Apply corners',1.2)
        click('Create PDF  ·  1',3)
        label=next((t for t,b,pkg,r in tree() if pkg==QA and t.startswith('Review possible fields (')),None)
        need(label=='Review possible fields (5)','Expected five fields and no heading proposal')
        print(label,flush=True)
        click(label)
        expected=['owner name','driver name','vehicle id','inspection date','signature']
        seen=[]
        for i in range(3):
            for text,b,pkg,r in tree():
                key=text.lower()
                if pkg==QA and key in expected and key not in seen:seen.append(key)
            if seen==expected:break
            swipe(570,1920,570,760,530)
        need(seen==expected,'Missing or out-of-order recognized labels')
        print('Optimized offline correction, PDF creation, OCR and suggestions passed')
    finally:
        if old=='0':adb('shell','cmd','connectivity','airplane-mode','disable')
if __name__=='__main__':test()
