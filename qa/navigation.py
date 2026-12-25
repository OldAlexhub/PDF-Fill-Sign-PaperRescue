"""Test system bar geometry only on the isolated QA emulator. Restore original settings."""
from qa.drive import *
from qa.capture import open_school
import json

PREFIX='com.android.internal.systemui.navbar.'
def mode():
    current=[s[4:].strip() for s in adb('shell','cmd','overlay','list').splitlines() if s.startswith('[x] '+PREFIX) and s[4:].strip() in [PREFIX+'gestural',PREFIX+'threebutton']]
    need(len(current)==1,'Unsupported starting navigation mode')
    return current[0]
def switch(to):
    if mode()!=to:
        adb('shell','cmd','overlay','enable-exclusive','--category',to)
        time.sleep(1.6)
    need(mode()==to,'Navigation mode unavailable')
def measure(modeName,rotation,buttons):
    time.sleep(1.1)
    ui=tree()
    windows=adb('shell','dumpsys','window')
    need(QA+'/' in next(l for l in windows.splitlines() if 'mCurrentFocus=' in l),'QA not in foreground')
    nav=next(l for l in windows.splitlines() if 'type=navigationBars frame=' in l and 'visible=true' in l)
    left,top,right,bottom=map(int,re.findall(r'\d+',nav.split('frame=')[1].split(' ')[0]))
    side=nav.split('sideHint=')[1].split()[0]
    gaps=[]
    for name in buttons:
        matches=[b for text,b,pkg,_ in ui if pkg==QA and text==name and b[2]>b[0] and b[3]>b[1]]
        need(matches,'Missing control '+name)
        x,y,r,b=max(matches,key=lambda a:(a[3],a[2]-a[0]))
        gap={'BOTTOM':top-b,'LEFT':x-right,'RIGHT':left-r}[side]
        need(gap>=0,'Control overlaps Android navigation '+name)
        gaps.append(gap)
    result=dict(mode=modeName,rotation=rotation,edge=side,controls=buttons,minimumGapPx=min(gaps))
    print(result,flush=True)
    out=ROOT/'.local/evidence'/('navigation-'+modeName+'-'+str(rotation)+'-'+buttons[0]+'.png')
    out.write_bytes(sp.check_output(['adb','-s',EM,'exec-out','screencap','-p']))
    return result
def test():
    confirm()
    original=mode()
    restore=adb('shell','wm','user-rotation').strip().split()
    need(restore[0] in ('lock','free'),'Unknown starting rotation')
    initialAngle=adb('shell','settings','get','system','user_rotation')
    results=[]
    try:
        home()
        for m in ['gestural','threebutton']:
            switch(PREFIX+m)
            for angle in (0,1,3):
                adb('shell','wm','user-rotation','lock',angle)
                results.append(measure(m,angle,['Home','Library','Tools','Profiles']))
            adb('shell','wm','user-rotation','lock','0')
            time.sleep(1)
            open_school()
            results.append(measure(m,0,['Fields 9','Find fields','Template','Search','Organize']))
            click('Review')
            results.append(measure(m,0,['Choose export options']))
            back()
            back()
    finally:
        adb('shell','wm','user-rotation','lock',initialAngle)
        adb('shell','wm','user-rotation',*restore)
        switch(original)
    (ROOT/'qa/navigation.json').write_text(json.dumps(results,indent=2))
if __name__=='__main__':test()
