# Upload key continuity

This is a new package for Old Alex Hub, LLC. The inherited debug key is separate. Production uses a local RSA upload key made with Android Studio JBR keytool. The project ignores the entire android/keystore directory. Do not include it in source archives, shared folders, crash reports or Play assets.

Back up the complete android/keystore directory in two private, independently encrypted locations under the developer's control. Limit Windows permissions to the owner. Keep a separate secure record of the certificate fingerprint and the recovery procedure. Test restoration on an offline trusted machine by running `python release.py --generate-key-only` with the directory already restored. This checks its existing hash and alias. Never recreate a missing key for an existing application. If any part is lost, restore the matching set. For an enrolled Play application, verify the upload certificate in Play Console before any release and follow its official key recovery workflow when needed.

The project file upload-certificate.sha256 records only the public certificate fingerprint. Keep it in version control. If signing files are missing on a new workstation the script refuses to create a replacement while this record exists.

Only the AAB goes to Play. APK and AAB signatures are verified against the same local certificate. No upload or enrollment was performed. The local key is distinct from any Play App Signing key.
