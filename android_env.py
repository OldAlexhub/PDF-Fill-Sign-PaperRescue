import os, shutil, subprocess as sp, re, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
ANDROID=ROOT/'android'
OUT=ANDROID/'app/build/outputs'
BASE='com.oldalexhub.paperrescuefill'
def need(test,msg):
    if not test: raise SystemExit(msg)
def run(*cmd,cwd=ROOT,**kw):
    p=sp.run(list(map(str,cmd)),cwd=cwd,stdout=sp.PIPE,stderr=sp.PIPE,**kw)
    need(p.returncode==0,Path(cmd[0]).name+" failed. Check tool installation and device readiness.")
    return p.stdout.decode('utf8','replace').strip()
def sha(path):
    with open(path,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def setup(verbose=False):
    for f in ['package.json','android/gradlew.bat','android/app/build.gradle','assets/logo.png']:
        need((ROOT/f).is_file(),'Missing '+f)
    java=next((p for p in [Path(os.getenv('JAVA_HOME','missing')),Path(os.environ['ProgramFiles'])/'Android/Android Studio/jbr',Path(shutil.which('javac') or 'missing').parent.parent] if all((p/'bin'/(n+'.exe')).exists() for n in ['java','javac','keytool','jarsigner'])),None)
    need(java,'Install Android Studio with JBR or set JAVA_HOME to JDK 21')
    lp=ANDROID/'local.properties'
    old=lp.read_text('utf8') if lp.exists() else ''
    prop=re.search(r'(?m)^\s*sdk\.dir\s*=(.*)$',old)
    choices=[prop[1].strip().replace('\\:',':').replace('\\\\','\\') if prop else '',os.getenv('ANDROID_HOME'),os.getenv('ANDROID_SDK_ROOT'),Path(os.environ['LOCALAPPDATA'])/'Android/Sdk']
    sdk=next((Path(p).resolve() for p in choices if p and (Path(p)/'platform-tools/adb.exe').exists() and (Path(p)/'build-tools/37.0.0/aapt.exe').exists() and any((Path(p)/'platforms'/n/'android.jar').exists() for n in ['android-37','android-37.0'])),None)
    need(sdk,'Install SDK platform 37, build-tools 37.0.0 and platform-tools, then set ANDROID_HOME')
    bt=sdk/'build-tools/37.0.0'
    os.environ.update(JAVA_HOME=str(java),ANDROID_HOME=str(sdk),ANDROID_SDK_ROOT=str(sdk),PATH=os.pathsep.join(map(str,[java/'bin',sdk/'platform-tools',bt,os.environ['PATH']])))
    new='\n'.join([l for l in old.splitlines() if not re.match(r'^\s*sdk\.dir\s*=',l)]+['sdk.dir='+sdk.as_posix().replace(':','\\:')])+'\n'
    if old!=new:lp.write_text(new,encoding='utf8')
    if verbose:
        print(run('java','--version').splitlines()[0],java,'\nkeytool',shutil.which('keytool'),'\nSDK / ANDROID_HOME / ANDROID_SDK_ROOT',sdk,'\n',lp,'sdk.dir='+sdk.as_posix(),'\nadb',shutil.which('adb'),'\nwrapper',ANDROID/'gradlew.bat','\nBuild tools ready',bt,flush=True)
    return bt
def gradle(*tasks):
    setup()
    need(sp.call([str(ANDROID/'gradlew.bat'),*tasks,'--max-workers=4','--console=plain'],cwd=ANDROID)==0,'Gradle failed')
