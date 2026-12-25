"""Scoped Android automation, restricted to the disposable QA AVD."""
from qa_device import *
import xml.etree.ElementTree as ET
QA=BASE+'.qa'
def confirm():
    setup()
    need(target(EM)=='avd','Requires PaperRescueFill_QA')
    need('True' in run('powershell','-NoProfile','-Command',"(Get-Process -Name 'qemu*' | Where-Object {$_.MainWindowTitle -like '*PaperRescueFill_QA:5566*' -and $_.MainWindowHandle -ne 0}).Responding"),'Expected emulator window is unavailable')
    need('package:'+QA in adb('shell','pm','list','packages',QA),'QA unavailable')
def home():
    confirm()
    adb('shell','am','force-stop',QA)
    adb('shell','am','start','-W','-n',QA+'/'+BASE+'.MainActivity')
    time.sleep(2.5)
def tree():
    for attempt in range(4):
        raw=adb('exec-out','uiautomator','dump','/dev/tty')
        if '<hierarchy' in raw and '</hierarchy>' in raw:
            root=ET.fromstring(raw[raw.index('<hierarchy'):raw.index('</hierarchy>')+12])
            break
        time.sleep(.8)
    else:raise RuntimeError('No complete QA accessibility hierarchy')
    return [(n.get('text') or n.get('content-desc') or '',list(map(int,re.findall(r'\d+',n.get('bounds','')))),n.get('package'),n.get('resource-id','')) for n in root.iter('node')]
def tap(x,y,pause=.6):
    adb('shell','input','tap',x,y)
    time.sleep(pause)
def swipe(x,y,u,v,ms=350):
    adb('shell','input','swipe',x,y,u,v,ms)
    time.sleep(.6)
def click(s,pause=.6,system=False):
    for i in range(3):
        for text,b,pkg,rid in tree():
            if (text==s or rid==s) and (pkg==QA or (system and pkg in ['com.google.android.documentsui','com.android.documentsui','com.android.printspooler','com.google.android.printspooler'])):
                x,y,r,bottom=b
                if r>x and bottom>y:
                    tap((x+r)//2,(y+bottom)//2,pause)
                    return
        time.sleep(.5)
    raise RuntimeError('Missing visible action '+s)
def back():
    adb('shell','input','keyevent','KEYCODE_BACK')
    time.sleep(.55)
def dump():
    confirm()
    print(ascii([(x[:40],b) for x,b,p,r in tree() if x and p in [QA,'com.google.android.documentsui','com.android.documentsui','com.android.printspooler','com.google.android.printspooler']])[:3700])
