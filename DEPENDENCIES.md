# Build and license inventory

Reviewed December 24, 2026. Production targets Android 17 (API 37), minimum API 26. SDK platform android-37.0, build tools 37.0.0, NDK 28.2.13676358, Gradle 9.4.1, AGP 9.2.1, Kotlin 2.3.21, JBR 21.0.8, Node 24.22.2 and npm 11.6.4. Only arm64-v8a and x86_64 are included. Gradle legacy React Native variant APIs emit migration warnings. Preserve the supplied Gradle wrapper and NDK pin.

| Component | Pin | Purpose | License or terms |
|---|---|---|---|
| React Native, Hermes | 0.89.1, matching engine resolved by React Native | Android UI, JavaScript | MIT and upstream notices |
| React | 19.3.0 | UI | MIT |
| Safe Area Context | 5.11.1 | Insets | MIT |
| PDFBox Android fork | com.dineshdev 2.0.27.1 | Android form read/write, appearances, encryption, page operations | Apache 2.0 |
| Bouncy Castle | 1.87, jdk15to18 | PDF security dependencies | Bouncy Castle permissive license |
| Android framework PdfRenderer | OS | PDF preview | Android platform |
| AndroidX ExifInterface | 1.4.2 | Image orientation | Apache 2.0 |
| AndroidX CameraX | 1.7.0 | Live preview, analysis, capture | Apache 2.0 |
| OpenCV Android | 4.14.0 | Page contours, perspective detection and illumination estimation | Apache 2.0 with third-party notices |
| ML Kit Text Recognition | 16.0.1, bundled Latin | Offline OCR | Google ML Kit terms |
| Google Mobile Ads | 25.6.0 | Browsing banner and completed-job interstitial | Google Mobile Ads SDK terms, demo and production only |
| UMP | 4.0.0 | Consent messages | Google terms, demo and production only |
| AndroidX WorkManager | 2.12.0 | Ad dependency override for optimized initialization | Apache 2.0, ad variants |
| Material Icons | static font, Google repository | Android glyphs | Apache 2.0, assets/Material-LICENSE.txt |
| Noto Sans Arabic | regular static instance from Google Fonts | Arabic appearance rendering | SIL OFL 1.1, assets/OFL.txt |

The complete JavaScript resolution with license metadata is in package-lock.json. The Android audit exports Gradle graph coordinates in qa/dependencies.json and raw resolution reports under .local, including substitutions. Version pairs in the inventory may be requested versions preceding a Gradle substitution. Google SDKs are proprietary. Verify the publisher's acceptance of provider terms and attribution obligations before distribution. This is a technical inventory, not legal clearance.

Test and artwork tooling stays outside the APK. Python 3.12, ReportLab 4.2.5 (BSD), pypdf 6.21.4 (BSD), pypdfium2 5.10.1 (Apache/BSD and PDFium notices), Pillow 12.3.0, NumPy and OpenCV Python generate deterministic fixtures and verify results. The logo paths and feature graphic were authored for this application and rendered with @resvg/resvg-js 2.6.2.

Primary references checked during implementation include [CameraX](https://developer.android.com/jetpack/androidx/releases/camera), [OpenCV license](https://opencv.org/license/), [PDFBox Android fork](https://central.sonatype.com/artifact/com.dineshdev/pdfbox-android/2.0.27.1), [ML Kit Latin recognition](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [16 KB compatibility](https://developer.android.com/guide/practices/page-sizes) and [Play target API requirements](https://developer.android.com/google/play/requirements/target-sdk).
