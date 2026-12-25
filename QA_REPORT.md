# PaperRescue Fill • QA record

**INCOMPLETE** · December 24–25, 2026 · Windows 11 · Eastern time · Old Alex Hub, LLC

Source base dff77e1 with local changes. Runtime and build inputs SHA-256 44c6b9bb12f3dddd22eac02b5426cd4a87d1da374f223a2ea886a724cda623fa, 64 files, calculated by python qa/digest.py. Android 1.0.0 (1). See DEPENDENCIES.md for pinned versions and README.md for PowerShell commands.

## What was exercised

| Check | Result | Evidence |
|---|---|---|
| Fresh npm ci | Pass | Repeat using copies of the final lockfile and package manifest in an empty working directory, 862 packages. Deprecated dev dependencies warned. |
| Strict TypeScript, ESLint | Pass with warnings | 0 errors, 80 inline-style warnings |
| Android lint | Pass with warnings | noAdsDebug 0 errors, 49 warnings. productionRelease 0 errors, 40 warnings. Gradle also warns about deprecated APIs. |
| Jest | 6 passed | Recipient isolation, ranges, profile ambiguity, required fields, invalid formats, overflow, header filtering, order and duplicate detection |
| Kotlin JUnit | 3 passed | Affine round-trip for all rotations at two page units, synthetic first-session and pacing checks |
| Deployment tests | 2 passed | Six simulated rejections and positive class checks. Authorization policy simulated in the unit test. USB deployment checked separately. |
| Device instrumentation | 14 passed | API 36 noAdsDebug. Includes conditional seed helper. Schema migration on an in-memory v1 test table, encrypted file tamper detection, forms, exports, scans, page order, cancellation, restrictions, timing and benchmark capture. |
| Independent parser and renderer | Pass on listed fixtures | pypdf and PDFium checks in qa/verify.py |
| Offline gallery workflow | Pass | API 36 noAdsRelease, 23:49. Airplane mode enabled, original state restored afterward. No Internet permission. |
| USB device | Partial | Samsung SM-S928U1, API 37 arm64-v8a. Scoped offline QA deployment, version, permissions, binary hash and actual navigation bounds verified. User confirmed physical capture and straightening. |
| Optimized consent and banner | Partial | Optimized app startup and graceful consent service failure verified. Final automated sample serving unavailable. |

The 25 automated test cases in the four suites above passed. Coverage gaps are recorded separately below. A passing automated case does not imply completion of the corresponding feature or hardware matrix.

## Device record

- Pixel 6 profile, API 36 Google APIs x86_64, PaperRescueFill_QA on emulator-5566. Visible 1080 × 2400 portrait, gesture navigation, cutout. Main workflow, optimized and debug QA and sample advertising tests. The preexisting Medium Phone AVD lacked space during the first install attempt. The dedicated replacement was verified by name, emulator properties, API, boot status, Package Manager and visible responding window.
- Nexus 5 profile API 26 x86_64, PaperRescueFill_26 on emulator-5568. Compact 1080 × 1920, three-button navigation, Arabic dark UI at 130% font on the earlier build. Optimized demo startup also exercised. Full accessibility traversal remains open.
- Pixel Tablet profile API 37 x86_64, PaperRescueFill_37 on emulator-5570. 2560 × 1600 landscape, 16384-byte page size. Optimized QA Home and demo release startup. Additional image installed with isolated SDK files after the shared emulator updater encountered a Windows lock. The shared emulator installation was restored from its matching archive.
- The additional USB test used a single confirmed Samsung phone. Its global settings were unchanged. No phone screen, notifications or personal documents were captured. No full physical device identifiers are recorded. Secondary-device layout checks occurred during development and are not a full final regression on each device.

## Navigation clearance • December 24–25

A previous 420 dpi phone-emulator layout ended at pixel 2338 while the gesture bar started at 2337. ScreenContainer now wraps the whole UI in a native SafeAreaView. The 6 dp touch clearance is separate from the Android inset. SafeBottomBar sits inside the reserved area, the editor shares the same boundary, and ad sizing takes account of horizontal insets.

On the verified Samsung SM-S928U1 (Android API 37, 1440 × 3120, 600 dpi, three-button navigation), the QA app's four tab touch rectangles ended at y=2917. The system navigation frame covered y=2940 through the bottom of the display. Clearance was 23 physical pixels. This was a portrait measurement using app-scoped view geometry and Android system inset coordinates. No phone image was taken. The original phone navigation configuration was retained.

On the dedicated Pixel 6 API 36 emulator, python -m qa.navigation passed all ten cases. The four tabs had at least 16 px clearance in portrait and both landscape directions, in both gesture and three-button modes. The three-button frame moved to the right and then left in landscape. The portrait editor's lower controls cleared the system area by 16 px and the review export button by 42 px in both modes. The test restored gesture navigation and automatic rotation. See navigation.json for individual results. The navigation update also passed TypeScript, the six JS tests, the two deployment tests, Android build and lint, the dual QA audit and static checks of the signed files. The broader 14-case device regression above preceded this layout-only app revision.

## Scanner

The CameraX view analyzes luminance on a background executor. The shutter waits for steady corners, acceptable confidence, margins and quality for at least 1.05 seconds. Movement and long frame gaps reset the timer. Manual capture, gallery fallback, corner editing and retake remain available. Image import applies orientation, perspective correction and optional illumination normalization before PDF creation. The phone owner reported successful automatic capture and straightening during the physical test. Trigger latency and accuracy on a larger set of physical pages have not been measured.

The first gallery test highlighted the heading separator as a sixth field and placed longer rules first. After changing heading rejection and reading order, the same tilted vehicle page produced five fields in order, owner name, driver name, vehicle ID, inspection date and signature. The optimized airplane-mode test exercised the Android file picker, detected-page status, manual adjustment screen, application of corners, PDF creation, bundled OCR, opening the suggestions and scrolling through all five labels. No fields or signature were accepted automatically. Earlier emulator camera checks included permission denial, fallback and manual capture of the synthetic scene.

In qa/scanner_fixtures.py seven synthetic photos have known quadrilaterals and one deliberately has no outer border. The native scanner found 7/7 with worst absolute normalized axis error 0.006511 on the blurred photo, below the test threshold 0.035. It flagged blur and glare in the labeled examples and abstained on the borderless image, retaining the full frame. Perspective, shadow, contrast, noise and side-angle examples are included. See qa/edges.json. No population or physical-camera accuracy is inferred.

## Detection benchmark

The development set and evaluation set use different fixed seeds, varying labels, spacing, placement and rendered noise. The 20 held-out synthetic pages have 139 input boxes and four layout families. These are closely related generated forms. Results should not be extrapolated to arbitrary paperwork. The development retest is preserved in qa/development-retest.json. Evaluation truth is in qa/truth.json. Recognition runs on Android. node qa/benchmark.cjs evaluates the app matcher against the device observations. Candidates are considered by confidence, with one-to-one greedy IoU ≥ 0.5. High confidence means score ≥ 0.90.

| Family, 5 each | Truth | Proposed | Matched | High matched / proposed | Correct labels | Simulated hits | Abstained | Wrong |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Underlines | 34 | 35 | 34 | 26/27 | 34 | 6 | 28 | 0 |
| Two columns | 35 | 35 | 35 | 29/29 | 35 | 13 | 22 | 0 |
| Boxes | 36 | 36 | 36 | 28/28 | 36 | 9 | 27 | 0 |
| Noisy | 34 | 34 | 34 | 23/23 | 34 | 8 | 26 | 0 |

Overall precision 139/140 (99.29%), high precision 106/107 (99.07%), clean recall 105/105, noisy recall 34/34 and label equality ignoring case 139/139 matched. One extra high-confidence underline proposal remains. Both aggregate fixture targets were met. The profile test supplies the expected role and exact key to a synthetic lookup. It yielded 36 correct suggestions and 103 abstentions with zero wrong values. It does not measure learned person selection or real-world identity accuracy. Profile use is deliberate. The test data contains no personal records.

## PDF validation

- Two-page synthetic school form with eight native fields. The Android test used editable and flattened copies, a drawn appearance, shared guardian, second child, no original mutation and a separate protected copy. Independent verification inspected AcroForm values, decoded streams, objects including annotations and metadata, incremental trailer, signature pixels and text on both pages. No previous child's name, first teacher, first-only email or signature pixels were found in the tested second export. A blank source with no prior revisions is essential. This cannot prove removal from an arbitrary supplied source.
- Actual UI testing included a deliberate drawing, save through Android's picker, reopening a two-page copy and print preview during development. Nothing was printed or sent. Repeated launches and force-stops retained the draft. The saved copy was independently parsed. Automated recipient export and UI suggestion review are separate checks.
- The rotation fixture has nonzero crop origins, all four right angles and a measured highlight. At 2 pixels/point PDFium returned edge errors of 0, 0, 0, 0 points against the 2-point allowance. Reordered pages read 4, 1, 2, 2. The 100-page file opened and the last page rendered. A malformed file was rejected.
- Parsed choice, multiline, radio and read-only values, transparent image pixels, flattened field removal and a two-page duplicated form. Checked password rejection and acceptance with two libraries. Signed-form sentinel, XFA and restricted files were blocked for mutation. The signature fixture tests a marker, not certificate authenticity.
- A 1-byte compression target missed as expected. A 1 MiB target fit the sample. This second case does not prove attainment when substantial recompression is necessary. Page text is retained where possible. Mixed Arabic and English rendered visibly in independent preview. Shaping is by Android with bundled Noto Sans Arabic. Non-ASCII appearances can be rasterized. Selectable embedded Arabic PDF font runs remain incomplete.

## Timings and workflow

Pre-navigation-change regression from 23:49:58 ET, Intel Core Ultra 9 285 host, API 36 Pixel 6 emulator. Native debug instrumentation took 10.764 seconds. On the 14,000-byte synthetic school PDF, import plus first 1200-pixel render took 45 ms, the mean of 16 alternating page renders was 4.53 ms, and a local export took 48 ms. This excludes the destination picker. Optimized cold Activity launch via am start -W measured 634 ms. Across 43 samples during launch and three school-draft openings the highest observed PSS was 135,967 KiB and RSS was 213,904 KiB. Sampling can miss transient peaks. These are emulator observations.

The optimized reuse check selected Noah Ellis and Taylor Ellis in the Templates UI. The review contained both, without Maya Ellis, Grade 4 or Jordan Lee. Android UI automation also opened a signed draft, the two-page review, export settings, generated file preview, profiles, template list, settings and automatic scan correction. The eight PNGs are in ../releases/screenshots. An initial incomplete UIAutomator hierarchy occurred after capture. The reader now retries transient missing hierarchies. The rerun completed at 23:52 ET. The Home image was recaptured at 23:53 after marking the synthetic saved copy as a favorite. After the navigation change all eight captures were refreshed and visually inspected at 00:01 ET on December 25.

## Ad and release checks

The public build is ad-supported. The QA artifacts have no advertising adapter implementation beyond the no-op version. The receipt checksums are SHA-256.

| Variant | Artifact fingerprint | Scope |
|---|---|---|
| noAdsDebug | ce8b5ce7bd855e42c779ea14144bbd2038552cb56afc9a302d268dbeab5622a1 | QA · Metro |
| noAdsRelease | ef18924ce4c688f8cc0d5c6dffcb5dafb3b3cebabd19c27e38d964e63bf179a2 | QA · embedded JS, no Internet |
| demoAdsRelease | 0cc291dcdb31981960eb833c6accf3802454c97e5af5134123e4619ed17068f8 | Rebuilt and statically checked, serving tests on earlier build |
| productionRelease APK | c4d1ca48376edb6ab9f185fd6db62ebf89b80ca317a857bc932d7b2e3411d54e | 144,785,646 bytes |
| productionRelease AAB | 8903c2499c11e2b1ac291e7734a292b6bed5d44dcfa8d6f79de0aaf6ba63d490 | 76,067,455 bytes |

- QA audit inspected both Gradle graphs, merged manifests, APK manifests, compiled resources, DEX, debug Metro bundle and release JS. The disallowed advertising SDK, consent SDK, advertising identifier, metadata and provider tokens were absent. The optimized manifest contains camera, biometric and application-local receiver permissions. INTERNET and ACCESS_NETWORK_STATE are absent. The installed QA package was checked at version 1. No ad slot appeared in QA. The installed USB APK SHA-256 matched the audited noAdsRelease file. Its package permissions excluded INTERNET and AD_ID. No packet-level verification was performed.
- Demo debug showed the actual emulator test consent message and the Do not consent path, then the Google Test Ad label on Home and Tools. Profiles had no banner. No ad clicks. A startup crash in an earlier optimized build was traced to the Room WorkDatabase constructor. The WorkManager override and R8 retention fixed startup. ML Kit registrar retention fixed missing reflected constructors. The optimized demo subsequently launched, but consent refresh reported a request failure on the emulator network. The UI remained usable and showed no ad. Final optimized serving, rotation with a filled ad, controlled no-fill and the full set of region changes remain unverified. No real user monetization was measured. Frequency tests used synthetic events only.
- Production is signed files only. Static verification covered the exact supplied three identifiers, absence of sample publisher tokens, package and version, release flags, absence of named fixture or key files, apksigner, jarsigner, public certificate match, bundletool validation, zip alignment and 30 ELF libraries with load alignment at least 16 KiB in both production APK and offline QA APK. The public artifacts are kept separate from developer APKs. No production install, live serving, publishing or console access was performed.

## Reproduction and open work

From the app root with Metro available, run the README installation and fixture setup, npm.cmd run typecheck, npm.cmd run lint, npm.cmd test -- --runInBand, python -m unittest test_guard, python -u -m qa.regression, python qa_audit.py and python -m qa.offline_scan. The last command creates a synthetic scan in the dedicated QA AVD. Use python release.py --screenshots-only to return to the example. Use python deploy.py demoAdsRelease --emulator emulator-5570 for the supported tablet AVD. Build production with python release.py --no-clean --skip-screenshots. Retain the existing private signing directory. Never use production to verify sample ads.

Open checks and limitations are grouped below. None is counted as passed.

1. USB authorization and installation passed. The phone owner confirmed automatic capture. Physical touch placement precision, system pickers, credential challenge, reboot and sustained offline and online observations on hardware remain open. Use synthetic data only.
2. Accessibility and stress coverage is incomplete. TalkBack traversal, keyboard and enlarged-text combinations, lock timeout and credential loss, low-storage writes, revoked providers, interrupted export, long repeat and concurrency runs, memory leak analysis and external share-return behavior need further validation.
3. The app uses bounded page rendering, native serialized work and encrypted versioned snapshots. Independent high-zoom tiling, isolated parsing, a complete durable job recovery journal, explicit biometric-only authentication and full storage-failure recovery are unfinished. Do not rely on automatic detection to sanitize a prior recipient's source. The PDF renderer and writer support a subset of form features. Verification does not cover every tool, page-unit edge case, malformed input, signed document type or Arabic combination.
4. Live ad serving is intentionally untested. Confirm production consent messages, app registration, privacy policy hosting, publisher controls, third-party disclosures and Play review separately. No revenue guarantee.
