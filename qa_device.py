from deploy import *
import sys
def adb(*opts):return run('adb','-s',EM,*opts)
def test(seed=False):
    setup()
    need(target(EM)=='avd','Not the dedicated test AVD')
    pkg=BASE+'.qa'
    need(adb('shell','pm','list','packages',pkg).splitlines()[0] in ['package:'+pkg,'package:'+pkg+'.test'],'Missing QA')
    testapk=next((OUT/'apk/androidTest/noAds/debug').glob('*.apk'))
    info=run('aapt','dump','xmltree',testapk,'AndroidManifest.xml')
    need('package="'+pkg+'.test"' in info and 'android:targetPackage' in info and '"'+pkg+'"' in info,'Unexpected target')
    run('apksigner.bat','verify',testapk)
    h=sha(testapk)
    need(target(EM)=='avd' and sha(testapk)==h,'Changed target')
    need('Success' in adb('install','-r',testapk),'Test install failed')
    res=adb('shell','am','instrument','-w','-e','seed','yes' if seed else 'no',pkg+'.test/androidx.test.runner.AndroidJUnitRunner')
    folder=ROOT/'.local/evidence'
    folder.mkdir(exist_ok=True,parents=True)
    (folder/'instrument.txt').write_text(res,encoding='utf8')
    print(res[:2600])
    for name in ['editable.pdf','flat.pdf','second.pdf','protected.pdf','rotation.pdf','joined.pdf','compressed.pdf','ocr.json','observations.json','edges.json','times.json','widgets.pdf','widgetFlat.pdf','combined.pdf']:
        data=sp.run(['adb','-s',EM,'exec-out','run-as',pkg,'cat','files/'+name],capture_output=True)
        if data.stdout.startswith((b'%PDF-',b'{',b'[')):(folder/name).write_bytes(data.stdout)
    adb('shell','am','start','-W','-n',pkg+'/'+BASE+'.MainActivity')
    need('OK (' in res,'Device tests failed')
if __name__=='__main__':test('--seed' in sys.argv)
