# Deployment and advertising

## Guarded local builds

Run from the project root in PowerShell. `python deploy.py` defaults to noAdsDebug. It resolves the absolute Android SDK, verifies the emulator AVD, API, identity, system boot and Package Manager, builds the named APK, reads Gradle output metadata, checks its package, verifies its signature, inspects its contents, records the SHA-256 and source timestamp locally, then rechecks the device and file hash before installing. All Android operations use explicit serials. `--reuse` requires a matching local receipt. The noAds flavors use .qa, demoAds uses .demo. Automatic Gradle install and connected test tasks are disabled. The production package is disallowed by the deployment wrapper. Production is release-only.

Run `python -m unittest test_guard`, build both noAds variants and run `python qa_audit.py`. This inspects dependency reports, merged manifests, APK manifests, resources, DEX and both the debug Metro output and embedded release bundle. The audit creates a dual-hash receipt. QA release removes Internet and network state. Debug uses Metro. Before connecting an authorized phone, verify that USB debugging is available and confirm which physical device is intended. Store only that serial in the ignored .local/usb.txt file. Use `python deploy.py noAdsRelease --usb` for the confirmed phone. No production or demo APK is permitted on USB. A device class check is not proof that network observations or a reboot were tested. Do not use an unrelated installed package or production key for QA.

## Public app

Free with advertising. The UMP and Google Mobile Ads dependencies, manifest metadata and unit constants exist only in their own Gradle source sets. There is no ad toggle. Browsing screens can show a single anchored adaptive banner above a padded bottom bar. A required privacy entry is in Settings. Before requesting ads the native adapter refreshes UMP and checks request eligibility. A failure skips serving. No document data is used to build requests. Test geography is restricted by the flavor constant. QA is a native no-op.

A verified export is a possible completed job only after the user explicitly chooses Done to Home. Repeated attempts on the same saved revision use the same job key. The policy skips the first session and needs every third distinct completion, ten minutes of cooldown and fewer than two displays this session. The opportunity expires if no current eligible foreground ad is ready. No delayed presentation. Integration is not a revenue forecast.

## Release review

Reviewed December 24, 2026 using the official [quick start](https://developers.google.com/admob/android/quick-start), [test ads](https://developers.google.com/admob/android/test-ads), [banner](https://developers.google.com/admob/android/banner), [interstitials](https://developers.google.com/admob/android/interstitial), [consent](https://developers.google.com/admob/android/privacy), [AdMob policies](https://support.google.com/admob/answer/6128543) and [data disclosure](https://developers.google.com/admob/android/privacy/play-data-disclosure). Developer support contact was checked against [the developer's public Play listing](https://play.google.com/store/apps/details?id=com.oldalexhub.paperrescue). Mail delivery and control of the mailbox were not tested.

Confirm the publisher account, app registration, authorized domains, app-ads.txt, privacy messages, traffic restrictions, age and region settings, Play disclosures and policy hosting in the appropriate consoles. Those external settings remain unverified. No production ad was served or clicked and nothing was uploaded.
