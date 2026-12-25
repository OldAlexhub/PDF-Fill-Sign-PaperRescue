"""Sample only the dedicated QA process during a synthetic workflow."""
from qa.drive import *
from threading import Thread, Event
def measure():
    confirm()
    adb('shell','am','force-stop',QA)
    result=adb('shell','am','start','-W','-n',QA+'/'+BASE+'.MainActivity')
    samples=[]
    stop=Event()
    def poll():
        while not stop.is_set():
            text=adb('shell','dumpsys','meminfo',QA)
            row=re.search(r'TOTAL PSS:\s+(\d+)\s+TOTAL RSS:\s+(\d+)',text)
            if row:samples.append(tuple(map(int,row.groups())))
            stop.wait(.35)
    thread=Thread(target=poll,daemon=True)
    thread.start()
    try:
        time.sleep(2)
        for i in range(3):
            if not any(t=='Field trip permission' for t,*_ in tree()):swipe(550,1950,550,860)
            click('Field trip permission')
            if i==2:break
            back()
    finally:
        stop.set()
        thread.join()
    need(len(samples)>4,'Insufficient samples')
    report=dict(coldMs=int(re.search(r'TotalTime: (\d+)',result)[1]),samples=len(samples),maxPSSKiB=max(i for i,j in samples),maxRSSKiB=max(j for i,j in samples))
    print(report)
    (ROOT/'.local/evidence/memory.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':measure()
