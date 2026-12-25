"""No-ads gates. Only releases a USB receipt after both variants pass."""
from deploy import *
from test_guard import Guard
import unittest,struct
def elf(archive):
    results={}
    with zipfile.ZipFile(archive) as z:
        for n in z.namelist():
            if not n.endswith('.so'):continue
            f=z.read(n)
            need(f[:5]==b'\x7fELF\x02','Unsupported ABI')
            off=struct.unpack_from('<Q',f,32)[0]
            stride,count=struct.unpack_from('<HH',f,54)
            align=[struct.unpack_from('<Q',f,j+48)[0] for j in range(off,off+stride*count,stride) if struct.unpack_from('<I',f,j)[0]==1]
            need(align and min(align)>=16384,'Incompatible page alignment '+n)
            results[n]=min(align)
    need(bool(results),'No native code')
    return results
def audit():
    setup()
    need(unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(Guard)).wasSuccessful(),'Guard tests failed')
    graphs={}
    for v in ('noAdsDebug','noAdsRelease','demoAdsRelease','productionRelease'):
        print('Inspect',v,flush=True)
        data=run(ANDROID/'gradlew.bat',':app:dependencies','--configuration',v+'RuntimeClasspath','--console=plain',cwd=ANDROID)
        need('BUILD SUCCESSFUL' in data and ' FAILED' not in data,'Incomplete dependency resolution')
        (ROOT/'.local'/(v+'.txt')).write_text(data,encoding='utf8')
        graphs[v]=sorted(set(re.findall(r'\b([\w.-]+:[\w.-]+:[\w.-]+)(?: |$)',data,re.M)))
        if v.startswith('noAds'):
            path=apk(v)
            need(check(path,v)==BASE+'.qa','Invalid QA APK')
            graph=data.lower()
            manifest=(ANDROID/'app/build/intermediates/merged_manifest'/v/('processNoAds'+v[5:]+'MainManifest')/'AndroidManifest.xml').read_text('utf8').lower()
            for token in ['play-services-ads','user-messaging-platform','com.google.android.gms.ads','ca-app-pub-','permission.ad_id','com.google.android.ump','mobileadsinitprovider']:
                need(token not in graph and token not in manifest,'Unexpected QA dependency or manifest token '+token)
            if v.endswith('Release'):
                need('permission.internet' not in manifest,'Unexpected INTERNET')
                with zipfile.ZipFile(path) as z:need('assets/index.android.bundle' in z.namelist(),'Missing embedded bundle')
                print('16KB ELFs',len(elf(path)))
                run('zipalign','-c','-P','16','4',path)
            else:
                debug=sp.run(['node','node_modules/react-native/cli.js','bundle','--platform','android','--dev','true','--entry-file','index.js','--bundle-output','.local/debug.bundle','--max-workers','2'],cwd=ROOT,capture_output=True)
                need(debug.returncode==0,'Bundle inspection failed')
                raw=(ROOT/'.local/debug.bundle').read_bytes()
                for token in [b'ca-app-pub-',b'GoogleMobileAds',b'com.google.android.ump',b'com.google.android.gms.ads']:need(token not in raw,'Unexpected debug bundle token')
        else:need('play-services-ads:25.6.0' in data and 'user-messaging-platform:4.0.0' in data,'Missing ads dependencies')
    (ROOT/'qa/dependencies.json').write_text(json.dumps(graphs,indent=2))
    (ROOT/'.local/isolation.json').write_text(json.dumps([sha(apk('noAds'+b)) for b in ['Debug','Release']]))
    print('QA static audit passed')
if __name__=='__main__':audit()
