-keep class com.tom_roush.pdfbox.pdmodel.encryption.** { *; }
# Room instantiates this generated class by name at process start.
-keep class androidx.work.impl.WorkDatabase* { *; }
-keep class * extends androidx.room.RoomDatabase { <init>(); }
# ML Kit discovers registrar implementations from manifest metadata.
-keep class com.google.mlkit.**.*Registrar { *; }
-keep class * implements com.google.firebase.components.ComponentRegistrar { *; }
-keep class com.google.android.ump.** { *; }
-keep class org.opencv.** { *; }
-keep class org.bouncycastle.jcajce.provider.** { *; }
-keep class org.bouncycastle.jce.provider.** { *; }
-dontwarn java.awt.**
-dontwarn javax.imageio.**
-dontwarn javax.naming.**
-dontwarn org.bouncycastle.jsse.**
