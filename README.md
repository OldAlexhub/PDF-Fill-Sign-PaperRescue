# PDF Fill & Sign: PaperRescue

Old Alex Hub, LLC · Android only · com.oldalexhub.paperrescuefill · 1.0.0 (1)

**Status INCOMPLETE.** See QA_REPORT.md for actual checks and gaps. This application is separate from the existing PaperRescue scanner. The public build is free, funded by advertising, with no paid feature, account, document fee, watermark or ad gate. Production is for signed file creation only.

## Using the app

Choose **Open PDF**, **Scan**, **Photos** or **Templates** on Home. Documents are copied into the local workspace. Tap a form field or tap a blank part of a page to type. Select tools for checkmarks, dates, initials, signatures, drawings and images. The editor changes supported standard fields and adds appearances. It cannot rewrite arbitrary printed text, redact existing information or issue digital certificates. A signature here is a drawn mark. Check the generated file before sharing.

Scan automatically looks for all four edges. On a steady, sufficiently clear frame it triggers the shutter. Use Capture for manual timing or turn Auto off. Check the corrected preview, adjust handles or restore Full frame if an edge is wrong. Rotate, retake or change the filter before adding more pages. Create PDF runs bundled Latin recognition locally. Review proposed fields individually. Arabic input and display are supported independently of recognition. Always check small print, glare, paper edges and the order of pages.

Use a genuinely blank source for a template. Define roles and keys, then choose matching profiles for a fresh draft. Review every value and sign each copy explicitly. A scan or PDF can contain prior data in its pixels, original content, annotations or metadata. Automated warnings can miss it. Never reuse someone else's completed original. Keep a separate blank source. Use Review, choose output options, inspect the generated pages, and save to a new destination. Completed files saved outside the app remain with the selected provider.

## Windows setup

Run in PowerShell with Node 24, npm 11, Python 3.12, Android Studio JBR 21, SDK platform 37, build-tools 37.0.0, platform-tools and the NDK listed in DEPENDENCIES.md. Use a trusted local workstation. The existing debug key is for QA. No iOS release is configured.

~~~powershell
Set-Location 'G:\GooglePlay\AdApps\PDF Fill\PaperRescueFill'
python release.py --check-env
npm.cmd ci --no-audit --no-fund
$Sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
& "$Sdk\emulator\emulator.exe" -list-avds
~~~

If the dedicated AVD is already running, leave it running. Otherwise start the existing API 36 Google APIs Pixel 6 AVD visibly in its own window. Wait for boot and Package Manager. Use a second terminal in the same directory for deployment while Metro is active.

~~~powershell
Start-Process "$Sdk\emulator\emulator.exe" -ArgumentList '-avd PaperRescueFill_QA -port 5566 -no-snapshot'
& "$Sdk\platform-tools\adb.exe" -s emulator-5566 wait-for-device
& "$Sdk\platform-tools\adb.exe" -s emulator-5566 shell getprop sys.boot_completed
& "$Sdk\platform-tools\adb.exe" -s emulator-5566 shell pm path android
npm.cmd start -- --port 8081
~~~

~~~powershell
python deploy.py
python deploy.py noAdsRelease
~~~

The first command builds and runs noAdsDebug with scoped reverse. The second installs the optimized offline QA version with bundled JS. Both share the QA package. Use only one at a time. For USB requirements, the emulator-only demoAds variants, the static audit and the frequency policy, read DEPLOYMENT.md. Never use generic install or connected test tasks. Only the dedicated synthetic AVD should contain screenshot examples.

## Verification

Install the Python test libraries listed in DEPENDENCIES.md. Fixtures are in android/app/src/androidTest/assets. Regenerate with the commands below if needed. Start the debug build with Metro running before instrumentation. The optional seed flag adds fictional profiles and drafts only in the QA AVD. Use a disposable AVD without personal notifications or accounts.

~~~powershell
python -m pip install reportlab==4.2.5 pypdf==6.21.4 pypdfium2==5.10.1 Pillow==12.3.0 numpy opencv-python
python qa/extra.py
python qa/heldout.py
python qa/scanner_fixtures.py
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --runInBand
python -m unittest test_guard
python -c "from android_env import gradle; gradle(':app:testNoAdsDebugUnitTest',':app:lintNoAdsDebug',':app:lintProductionRelease',':app:assembleNoAdsDebugAndroidTest',':app:assembleNoAdsRelease')"
python deploy.py noAdsDebug
python qa_device.py --seed
python qa/verify.py
node qa/benchmark.cjs
python qa_audit.py
python deploy.py noAdsRelease
python -m qa.metrics
python release.py --screenshots-only
python qa/digest.py
~~~

The benchmark reads real device observations. Run the held-out generator last among the two layout datasets, as the development option overwrites the same assets. The screenshots assume English, default font, portrait 1080 × 2400, Home with the seeded school draft in the recent list and Downloads in the system photo picker. The script force-stops only the QA app, checks focus before capture and pushes a fictional photo to the disposable emulator. Manually sign and date the school example for the signed composition. The interactive mode can capture alternate screen arrangements. There is no phone screenshot automation.

## Architecture and limits

- App.tsx routes Home, Library, Tools, Profiles, editor and review, settings, scan and output. src/model.ts handles field proposals, role matching, validation, ranges and template copies. src/native.ts wraps the native command interface.
- Kotlin lives under android/app/src/main/java/com/oldalexhub/paperrescuefill. Workspace serializes native work, manages system pickers, printing, sharing and credential checks. Vault stores encrypted record payloads with revision counters in SQLite and wraps file keys with Android Keystore. Original files stay unchanged. Private temporary preview and sharing files can exist in cache.
- Paper uses PDFBox for form metadata, writing and validation. PdfRenderer renders bounded page bitmaps and thumbnails on demand. Geometry maps crop, rotation and page units. The editor uses page coordinates. The current implementation has a bounded page cache, no independent high-zoom tile pyramid or isolated parser service. Only open documents from trusted sources.
- CaptureActivity runs CameraX with latest-frame analysis. Scanner uses OpenCV contours, contrast, a page mask and focus and illumination estimates. Scan applies EXIF orientation, perspective correction and selectable processing. It compares OCR boxes against rendered rules and boxes. Recognition can miss fields and does not parse arbitrary PDF vector paths.
- Input reads are bounded at 48 MiB, PDF inspection at 300 pages and a scan group at 50 images for working memory. Large or complex files can exhaust memory earlier. Page arrangement uses flattened form appearances in a new file. Compression attempts smaller image encodings and can miss targets. It does not rasterize entire text pages. Signed and XFA documents are restricted. Some encrypted inputs are refused. Mixed-script text may render as shaped images and be unavailable for text selection. The Arabic font is bundled with the app.
- src/ui.tsx contains ScreenContainer, SafeBottomBar and SafeAdContainer. App.tsx mounts SafeAreaProvider. A native SafeAreaView reserves system bars and cutouts around the full screen once. The inner content leaves a further 6 dp clearance above the system area. SafeBottomBar stays in the normal flex flow. useSafeAreaInsets measures available banner width. On the dedicated API 36 emulator run python -m qa.navigation to check tab bounds, editor tools and export action in both navigation modes. It restores the original emulator settings. For clipping, inspect measured layout and the keyboard resize, safe bottom area, actual adaptive banner height and tab bar separately. Keep controls in normal flex flow and avoid adding the same bottom inset twice. Test rotation, gesture navigation, three-button mode and enlarged text.
- Generated launcher, editable artwork and licenses are in assets and Android resources. For optional artwork regeneration install @resvg/resvg-js@2.6.2 under .local and run node qa/brand.cjs. Store copy is in store_assets.

## Local signing and packaging

Run python release.py --check-env to repair ANDROID_HOME or SDK location errors. The wrapper looks for a valid JDK and keytool, checks sdk.dir, ANDROID_HOME, ANDROID_SDK_ROOT and the local Android SDK directory. It sets the child environment and writes a forward-slash sdk.dir with an escaped Windows drive colon while preserving unrelated properties. Install missing components in Android Studio if needed.

Keep the official bundletool-all-1.18.3.jar at .local/bundletool.jar. Preserve the existing ignored android/keystore folder. See SIGNING.md for private backup instructions. Restore the original key before building from a fresh checkout. Do not create another upload key for this package.

~~~powershell
python release.py --check-env
python release.py --no-clean --skip-screenshots
python release.py --screenshots-only --interactive
~~~

The default script builds, verifies and captures. --clean requests a Gradle clean. --no-clean reuses intermediates but removes the targeted Gradle production outputs before rebuilding. --skip-build copies documentation and optionally captures without certifying a fresh build. --generate-key-only validates existing material or initializes a genuinely new signing directory. --screenshots-only avoids signing. --skip-screenshots avoids device automation. --interactive accepts Enter for capture and q to stop.

The sibling releases directory contains builds, screenshots, branding, store-assets, docs and signing-info. Use the AAB for eventual Play submission after resolving QA and console requirements. These commands do not install production, publish, configure monetization accounts or send files.
