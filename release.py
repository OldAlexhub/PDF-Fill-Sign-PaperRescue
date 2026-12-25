"""Local signing and static validation only. Production is never installed."""
from android_env import *
import argparse, secrets, json, zipfile, datetime
RELEASE=ROOT.parent/'releases'
KEY=ANDROID/'keystore'
STORE=KEY/'upload.p12'
PROPS=KEY/'signing.properties'
STAMP=KEY/'certificate.sha256'
BUNDLE=ROOT/'.local/bundletool.jar'
PIN=ROOT/'upload-certificate.sha256'
def key():
    if not KEY.exists():
        need(not PIN.exists(),'This package already has an upload certificate. Restore the original signing directory.')
        need(not any((RELEASE/'builds').glob('PaperRescueFill-release.*')),'Restore previous signing backup. Refusing replacement.')
        need(not any(f for f in ANDROID.rglob('*') if f.suffix.lower() in ('.p12','.jks','.keystore') and f.name!='debug.keystore'),'Unexpected signing material. Restore original configuration.')
        KEY.mkdir()
        who=run('whoami')
        run('icacls',KEY,'/inheritance:r','/grant:r',who+':(OI)(CI)F')
        secret=secrets.token_hex(32)
        PROPS.write_text('password='+secret+'\n',encoding='ascii')
        env={**os.environ,'LOCAL_UPLOAD_PASS':secret}
        run('keytool','-genkeypair','-keystore',STORE,'-storetype','PKCS12','-alias','upload','-keyalg','RSA','-keysize','3072','-validity','11000','-storepass:env','LOCAL_UPLOAD_PASS','-dname','CN=PaperRescue Fill, O=Old Alex Hub LLC, C=US','-noprompt',env=env)
        STAMP.write_text(sha(STORE))
    need(all(f.is_file() for f in (STORE,PROPS,STAMP)) and STAMP.read_text().strip()==sha(STORE),'Missing or changed signing material. Restore backup. No replacement generated.')
    env={**os.environ,'LOCAL_UPLOAD_PASS':PROPS.read_text().strip().split('=',1)[1]}
    cert=run('keytool','-list','-v','-keystore',STORE,'-storepass:env','LOCAL_UPLOAD_PASS','-alias','upload',env=env)
    print('Local upload key verified')
    fingerprint=re.search('SHA256: ([A-Fa-f0-9:]+)',cert)[1].replace(':','').lower()
    need(len(fingerprint)==64,'Invalid signing certificate')
    if PIN.exists():need(PIN.read_text().strip()==fingerprint,'Wrong upload certificate. Restore matching backup.')
    else:PIN.write_text(fingerprint+'\n')
    return fingerprint
def validate(apk,aab,fp):
    cert=run('apksigner.bat','verify','--print-certs',apk)
    need(fp in cert.lower(),'APK signing mismatch')
    need('jar verified' in run('jarsigner','-verify',aab),'Bundle verification failed')
    need(fp in run('keytool','-printcert','-jarfile',aab).replace(':','').lower(),'AAB signing mismatch')
    need(BUNDLE.is_file(),'Download official bundletool-all-1.18.3.jar into .local/bundletool.jar')
    run('java','-jar',BUNDLE,'validate','--bundle='+str(aab))
    a=run('aapt','dump','badging',apk)
    b=run('java','-jar',BUNDLE,'dump','manifest','--bundle='+str(aab))
    need("package: name='"+BASE+"' versionCode='1' versionName='1.0.0'" in a,'APK package or version mismatch')
    need(all(v in b for v in ['package="'+BASE+'"','versionCode="1"','versionName="1.0.0"','ca-app-pub-7831002909037560~4109454050','android.permission.INTERNET']),'AAB manifest mismatch')
    need('application-debuggable' not in a and 'debuggable="true"' not in b,'Debug build')
    for f in (apk,aab):
        ids=[b'ca-app-pub-7831002909037560'+v for v in [b'~4109454050',b'/9869367995',b'/8494733260']]
        found=set()
        with zipfile.ZipFile(f) as z:
            for n in z.namelist():
                need(not re.search(r'qa/fixtures|school\.pdf|\.keystore$|signing\.properties|\.p12$',n),'Unexpected asset')
                if n.endswith(('.dex','.arsc','.bundle','Manifest.xml','.pb')):
                    raw=z.read(n)
                    for i in ids:
                        if i in raw or i.decode().encode('utf-16le') in raw:found.add(i)
                    need(b'3940256099942544' not in raw and '3940256099942544'.encode('utf-16le') not in raw,'Sample units in production configuration')
        need(len(found)==3,'Missing production configuration')
    run('zipalign','-c','-P','16','4',apk)
    print('APK and AAB signatures, package, v1.0.0 (1), production units, alignment and bundletool validation passed.')
def copy_docs():
    for d in ['builds','screenshots','branding','store-assets','docs','signing-info']:(RELEASE/d).mkdir(parents=True,exist_ok=True)
    for src,dst in [('assets','branding'),('store_assets','store-assets'),('android/app/src/main/res','branding/res')]:
        shutil.copytree(ROOT/src,RELEASE/dst,dirs_exist_ok=True)
    if PIN.exists():shutil.copy2(PIN,RELEASE/'signing-info'/PIN.name)
    for n in ('dependencies.json','edges.json','measured.json','development-retest.json','truth.json','navigation.json'):
        if (ROOT/'qa'/n).exists():shutil.copy2(ROOT/'qa'/n,RELEASE/'docs'/n)
    for f in ROOT.glob('*.md'):shutil.copy2(f,RELEASE/('signing-info' if f.name.startswith('SIGNING') else 'docs')/f.name)
def main():
    p=argparse.ArgumentParser()
    for a in ['check-env','generate-key-only','skip-build','skip-screenshots','screenshots-only','interactive']:p.add_argument('--'+a,action='store_true')
    p.add_argument('--clean',action=argparse.BooleanOptionalAction,default=False)
    args=p.parse_args()
    setup(True)
    if args.check_env:return
    if args.generate_key_only:key();return
    copy_docs()
    if not args.skip_build and not args.screenshots_only:
        fp=key()
        apk=OUT/'apk/production/release/app-production-release.apk'
        aab=OUT/'bundle/productionRelease/app-production-release.aab'
        for f in [apk,aab]:f.unlink(missing_ok=True)
        gradle(*(['clean'] if args.clean else []),':app:assembleProductionRelease',':app:bundleProductionRelease')
        need(apk.exists() and aab.exists(),'Missing fresh Gradle outputs')
        validate(apk,aab,fp)
        records={}
        for f in (apk,aab):
            dest=RELEASE/'builds'/('PaperRescueFill-release'+f.suffix)
            tmp=dest.with_suffix('.tmp')
            shutil.copyfile(f,tmp)
            need(sha(f)==sha(tmp),'Artifact copy mismatch')
            tmp.replace(dest)
            records[dest.name]=[dest.stat().st_size,sha(dest)]
            print(dest,*records[dest.name])
        (RELEASE/'signing-info/checksums.json').write_text(json.dumps(records,indent=2))
    else: print('Build skipped. No freshness claim.')
    if not args.skip_screenshots:
        from qa.capture import capture
        capture(args.interactive)
    for folder in ('builds','screenshots','branding','store-assets','docs','signing-info'):print(RELEASE/folder)
    print('Output',RELEASE,'\nSafe areas: App.tsx, src/ui.tsx. Upload AAB only after QA and console review. No publication or live ad tests.')
if __name__=='__main__':main()
