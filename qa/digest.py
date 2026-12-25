"""Source fingerprint of application runtime and build inputs."""
import hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files=[root/f for f in ['App.tsx','index.js','package-lock.json','package.json','app.json','metro.config.js','babel.config.js','android/app/build.gradle','android/app/proguard-rules.pro','android/build.gradle','android/gradle.properties','android/settings.gradle','android/gradle/wrapper/gradle-wrapper.properties']]
for parent in ['src','assets','android/app/src']:
    files.extend(p for p in (root/parent).rglob('*') if p.is_file() and not set(['androidTest','test']).intersection(p.parts))
h=hashlib.sha256()
for path in sorted(files):
    h.update(path.relative_to(root).as_posix().encode()+b'\0'+hashlib.sha256(path.read_bytes()).digest())
print(len(files),h.hexdigest())
