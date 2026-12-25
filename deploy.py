import argparse, json, zipfile, time
from android_env import *
EM='emulator-5566'
AVD='PaperRescueFill_QA'
DEVICES={EM:(AVD,'36'), 'emulator-5568':('PaperRescueFill_26','26'),'emulator-5570':('PaperRescueFill_37','37')}
ALLOW={fl+b:(BASE+s,classes) for fl,s,classes in [('noAds','.qa',{'usb','avd'}),('demoAds','.demo',{'avd'})] for b in ['Debug','Release']}
def guard(v,p,c,h,expected):
    need(v in ALLOW and ALLOW[v][0]==p and c in ALLOW[v][1] and len(h)==64 and h==expected,'Deployment refused by variant, package, device or SHA-256 allowlist')
def target(serial):
    lines=run('adb','devices','-l').splitlines()
    match=[l for l in lines if l.split()[:2]==[serial,'device']]
    need(len(match)==1,'Device missing, ambiguous or unauthorized')
    def adb(*args):return run('adb','-s',serial,*args)
    # Blank emulator properties on hardware must not shift the boot flag into the QEMU check.
    info=[adb('shell','getprop',prop) for prop in ['ro.kernel.qemu','ro.boot.qemu']]
    need(adb('shell','getprop','sys.boot_completed')=='1' and adb('shell','pm','path','android').startswith('package:'),'Android not ready')
    if serial in DEVICES:
        name,api=DEVICES[serial]
        need(info[0]=='1' and (info[1]=='1' or (api=='26' and not info[1])) and adb('emu','avd','name').splitlines()[0]==name and adb('shell','getprop ro.build.version.sdk')==api,'AVD identity changed')
        return 'avd'
    usb=ROOT/'.local/usb.txt'
    need(usb.exists() and serial==usb.read_text().strip() and re.fullmatch(r'[A-Za-z0-9_-]+',serial) and not serial.startswith('emulator-') and all(flag in ('','0','false') for flag in info) and 'adb' in adb('shell','getprop sys.usb.state').split(',') and serial==adb('shell','getprop ro.serialno'),'Unknown target')
    return 'usb'
def apk(v):
    fl,b=re.fullmatch('(noAds|demoAds)(Debug|Release)',v).groups()
    d=OUT/'apk'/fl/b.lower()
    data=json.loads((d/'output-metadata.json').read_text())
    need(data['variantName']==v and data['applicationId']==ALLOW[v][0],'Wrong Gradle variant')
    path=d/data['elements'][0]['outputFile']
    need(path.resolve().parent==d.resolve(),'APK path mismatch')
    return path
def check(path,v):
    manifest=run('aapt','dump','xmltree',path,'AndroidManifest.xml')
    p=re.search(r'package="([^"]+)"',manifest)[1]
    run('apksigner.bat','verify',path)
    tokens=[b'7831002909037560']
    if v.startswith('noAds'):
        tokens += [b'ca-app-pub-',b'com/google/android/gms/ads/',b'com/google/android/ump/',b'com.google.android.gms.ads.',b'permission.AD_ID',b'MobileAdsInitProvider']
        if v.endswith('Release'): need('android.permission.INTERNET' not in manifest,'QA has INTERNET')
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            if n.endswith(('.dex','.arsc','.bundle','Manifest.xml')):
                data=z.read(n)
                for t in tokens:need(t not in data and t.decode().encode('utf-16le') not in data,'Unexpected token '+t.decode()+' in '+n)
    if v.startswith('demo'):need('3940256099942544' in manifest,'Missing sample ID')
    return p
def deploy(v,serial,build=True):
    setup()
    c=target(serial)
    need(v in ALLOW and c in ALLOW[v][1],'Target not allowed')
    if build:gradle(':app:assemble'+v[0].upper()+v[1:])
    path=apk(v)
    receipt=ROOT/'.local'/(v+'.json')
    receipt.parent.mkdir(exist_ok=True)
    p=check(path,v)
    latest=max(f.stat().st_mtime_ns for d in ['android/app/src','src','assets'] for f in (ROOT/d).rglob('*') if f.is_file() and not any(x in f.parts for x in ['test','androidTest','production','demoAds','monetized'] if v.startswith('noAds')))
    latest=max(latest,*[(ROOT/f).stat().st_mtime_ns for f in ['App.tsx','android/app/build.gradle','package-lock.json']])
    record=[v,p,sha(path),latest]
    if build:
        guard(v,p,c,record[2],record[2])
        receipt.write_text(json.dumps(record))
    need(receipt.exists() and json.loads(receipt.read_text())==record,'Rebuild required, stale APK or receipt')
    if c=='usb':
        need((ROOT/'.local/isolation.json').exists() and json.loads((ROOT/'.local/isolation.json').read_text())==[sha(apk('noAds'+b)) for b in ['Debug','Release']],'Missing independent dual QA audit')
    def adb(*args):return run('adb','-s',serial,*args)
    existing=adb('shell','pm','list','packages',p)
    need(set(existing.splitlines()) <= {'package:'+p,'package:'+p+'.test'},'Unexpected package')
    if v.endswith('Debug'):adb('reverse','tcp:8081','tcp:8081')
    guard(v,p,target(serial),sha(path),record[2])
    need('Success' in adb('install','-r',path),'Install failed')
    need('versionCode=1 ' in adb('shell','dumpsys','package',p),'Version mismatch')
    adb('shell','am','start','-W','-n',p+'/'+BASE+'.MainActivity')
    time.sleep(2)
    need(adb('shell','pidof',p).strip(),'App exited during startup')
    print(v,p,c,record[2],flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('variant',choices=ALLOW,nargs='?',default='noAdsDebug')
    dest=parser.add_mutually_exclusive_group()
    dest.add_argument('--usb',action='store_true')
    dest.add_argument('--emulator',choices=DEVICES,default=EM)
    parser.add_argument('--reuse',action='store_true')
    a=parser.parse_args()
    deploy(a.variant,(ROOT/'.local/usb.txt').read_text().strip() if a.usb else a.emulator,not a.reuse)
