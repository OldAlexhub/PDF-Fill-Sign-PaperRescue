from qa.drive import *
from PIL import Image
from io import BytesIO
NAMES=['01-dashboard','02-main-feature','03-secondary-feature','04-insights-or-history','05-reports-or-settings','06-extra','07-extra','08-extra']
dest=ROOT.parent/'releases/screenshots'
def snap(i):
    time.sleep(.8)
    confirm()
    focus=next(l for l in adb('shell','dumpsys','window').splitlines() if 'mCurrentFocus=' in l)
    need(QA+'/' in focus,'Capture refused outside the QA app')
    data=sp.check_output(['adb','-s',EM,'exec-out','screencap','-p'])
    im=Image.open(BytesIO(data))
    need(im.format=='PNG' and im.height>im.width and im.width>=720 and im.convert('L').getextrema()[0]<100,'Invalid PNG')
    Image.open(BytesIO(data)).verify()
    dest.mkdir(exist_ok=True,parents=True)
    path=dest/(NAMES[i-1]+'.png')
    path.write_bytes(data)
    print(path,flush=True)
def open_school():
    if not any(text=='Field trip permission' and pkg==QA for text,b,pkg,rid in tree()):
        swipe(550,1950,550,900)
    if not any(text=='Field trip permission' and pkg==QA for text,b,pkg,rid in tree()):
        click('Library')
        click('Drafts')
        if not any(t=='Field trip permission' for t,*_ in tree()):swipe(550,1950,550,780)
    click('Field trip permission')
def capture(interactive=False):
    confirm()
    if interactive:
        for i in range(1,9):
            if input('Enter to capture '+str(i)+', q to stop ').strip().lower()=='q':break
            snap(i)
        return
    data=ROOT/'android/app/src/androidTest/assets/scan.jpg'
    adb('push',data,'/sdcard/Download/PaperRescue-Demo.jpg')
    adb('shell','am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file:///sdcard/Download/PaperRescue-Demo.jpg')
    home()
    snap(1)
    open_school()
    snap(2)
    click('Review')
    snap(7)
    click('Choose export options')
    swipe(545,1900,545,420)
    click('Generate preview',1.5)
    snap(8)
    home()
    click('Profiles')
    snap(3)
    click('Home')
    click('Templates')
    snap(4)
    back()
    click('Settings')
    snap(5)
    back()
    click('Photos',1)
    item=next((b for text,b,pkg,rid in tree() if text.startswith('PaperRescue-Demo.jpg') and pkg in ['com.android.documentsui','com.google.android.documentsui']),None)
    need(item,'Expected synthetic gallery image missing')
    tap(item[0]+55,item[1]+100,1.5)
    snap(6)
    home()
    open_school()
    need(len(set(sha(dest/(n+'.png')) for n in NAMES))==8,'Duplicate screenshot')
if __name__=='__main__':capture()
