package com.oldalexhub.paperrescuefill

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.*
import android.os.*
import android.view.*
import android.widget.*
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.*
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.ViewCompat
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.*

class CaptureActivity:ComponentActivity(){
    private val worker=Executors.newSingleThreadExecutor()
    private val executor by lazy{ContextCompat.getMainExecutor(this)}
    private val ar by lazy{intent.getBooleanExtra("ar",false)}
    private fun t(en:String,arabic:String)=if(ar)arabic else en
    private lateinit var preview:PreviewView
    private lateinit var overlay:Guide
    private lateinit var hint:TextView
    private lateinit var button:Button
    private var capture:ImageCapture?=null
    private var provider:ProcessCameraProvider?=null
    private var last=0L
    private var tracking=0L
    private var previous:FloatArray?=null
    private var priorFrame=0L
    private lateinit var mode:Button
    private var busy=false
    private var auto=true
    private val permission=registerForActivityResult(ActivityResultContracts.RequestPermission()){
        if(it)bind()else unavailable(true)
    }
    private inner class Guide:View(this@CaptureActivity){
        val stroke=Paint(Paint.ANTI_ALIAS_FLAG).apply{strokeWidth=7f;style=Paint.Style.STROKE;color=Color.rgb(60,246,199)}
        var points:FloatArray?=null
        var ratio=.75f
        override fun onDraw(c:Canvas){
            super.onDraw(c)
            val pts=points?:return
            val w=min(width.toFloat(),height*ratio)
            val h=w/ratio
            val path=Path()
            for(i in 0..3){
                val x=(width-w)/2+pts[i*2]*w
                val y=(height-h)/2+pts[i*2+1]*h
                if(i==0)path.moveTo(x,y)else path.lineTo(x,y)
                c.drawCircle(x,y,9f,stroke)
            }
            path.close()
            c.drawPath(path,stroke)
        }
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;setBackgroundColor(Color.rgb(11,35,52))}
        ViewCompat.setOnApplyWindowInsetsListener(root){view,insets->
            val pad=insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(pad.left,pad.top,pad.right,pad.bottom);insets
        }
        val dp=resources.displayMetrics.density
        val bar=LinearLayout(this).apply{orientation=LinearLayout.HORIZONTAL;gravity=Gravity.CENTER}
        fun control(label:String,action:(Button)->Unit)=Button(this).apply{
            text=label;isAllCaps=false;textSize=16f;minimumHeight=(56*dp).toInt()
            setTextColor(Color.WHITE);setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener{action(this)}
            bar.addView(this,LinearLayout.LayoutParams(0,-2,1f))
        }
        hint=TextView(this).apply{
            setTextColor(Color.WHITE);gravity=Gravity.CENTER;textSize=17f
            setPadding(24,36,24,36);text=t("Fit all four edges inside the frame","ضع حواف الورقة الأربع داخل الإطار")
        }
        preview=PreviewView(this).apply{implementationMode=PreviewView.ImplementationMode.COMPATIBLE;scaleType=PreviewView.ScaleType.FIT_CENTER}
        overlay=Guide()
        val frame=FrameLayout(this).apply{addView(preview);addView(this@CaptureActivity.overlay)}
        root.addView(hint)
        root.addView(frame,LinearLayout.LayoutParams(-1,0,1f))
        control(t("Cancel","إلغاء")){finish()}
        button=control(t("Capture","التقاط")){take()}.apply{setBackgroundColor(Color.rgb(0,121,108));isEnabled=false}
        mode=control(t("Auto ✓","تلقائي ✓")){
            auto=!auto;tracking=0
            it.text=if(auto)t("Auto ✓","تلقائي ✓")else t("Manual","يدوي")
        }
        root.addView(bar)
        setContentView(root)
        if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)bind()
        else permission.launch(Manifest.permission.CAMERA)
    }
    private fun unavailable(denied:Boolean){
        hint.text=if(denied)t("Camera permission is off. Choose a photo or allow camera access in Android settings.","إذن الكاميرا مغلق. اختر صورة أو اسمح بالكاميرا من إعدادات أندرويد.")else t("Camera unavailable. Import a photo instead.","الكاميرا غير متاحة. اختر صورة.")
        button.isEnabled=true;button.text=t("Photos","الصور")
        button.setOnClickListener{setResult(RESULT_FIRST_USER);finish()}
    }
    @SuppressLint("MissingPermission")
    private fun bind(){
        val future=ProcessCameraProvider.getInstance(this)
        future.addListener({
            if(isDestroyed||isFinishing)return@addListener
            try{
                val p=future.get()
                provider=p
                val lens=if(p.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA))CameraSelector.DEFAULT_BACK_CAMERA else CameraSelector.DEFAULT_FRONT_CAMERA
                val view=Preview.Builder().build().apply{surfaceProvider=preview.surfaceProvider}
                val snap=ImageCapture.Builder().setJpegQuality(96).setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build()
                val analysis=ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
                analysis.setAnalyzer(worker){image->
                    try{
                        val now=SystemClock.elapsedRealtime()
                        if(now-last>=165){
                            last=now
                            val plane=image.planes[0];val src=plane.buffer
                            val step=max(1,max(image.width,image.height)/640)
                            val w=image.width/step;val h=image.height/step
                            val bytes=ByteArray(w*h)
                            for(y in 0 until h)for(x in 0 until w)bytes[y*w+x]=src.get(y*step*plane.rowStride+x*step*plane.pixelStride)
                            val rot=image.imageInfo.rotationDegrees
                            val d=Scanner.frame(bytes,w,h,rot)
                            executor.execute{frame(d,if(rot%180==0)w.toFloat()/h else h.toFloat()/w)}
                        }
                    }catch(_:Exception){executor.execute{tracking=0}}finally{image.close()}
                }
                p.unbindAll()
                try{p.bindToLifecycle(this,lens,view,snap,analysis)}
                catch(_:IllegalArgumentException){
                    auto=false
                    mode.isEnabled=false
                    mode.text=t("Manual","يدوي")
                    hint.text=t("Center the page and tap Capture","ضع الصفحة في المنتصف ثم اضغط التقاط")
                    p.bindToLifecycle(this,lens,view,snap)
                }
                capture=snap
                button.isEnabled=true
            }catch(_:Exception){unavailable(false)}
        },executor)
    }
    private fun frame(d:Detection,ratio:Float){
        if(busy||isFinishing||isDestroyed||!hasWindowFocus())return
        overlay.ratio=ratio
        overlay.points=d.points.takeIf{d.found}
        overlay.invalidate()
        val stable=previous?.let{old->d.points.indices.all{abs(old[it]-d.points[it])<.015f}}==true
        val safe=d.found && d.quality.isEmpty() && d.confidence>.54 && d.points.all{it in .012f..0.988f}
        val now=SystemClock.elapsedRealtime()
        if(!auto || !stable || !safe || now-priorFrame>600){
            tracking=0L
            previous=d.points
        }else if(tracking==0L)tracking=now
        priorFrame=now
        hint.text=when{
            !d.found->t("Show all four edges • darker background helps","أظهر الحواف الأربع على خلفية أغمق")
            d.quality=="dark"->t("Move into better light","انتقل لإضاءة أفضل")
            d.quality=="glare"->t("Tilt slightly to avoid glare","غيّر الزاوية لتجنب الانعكاس")
            d.quality=="blur"->t("Hold steady • check focus","ثبّت الهاتف وتحقق من الوضوح")
            !safe->t("Move closer and keep the whole page visible","اقترب مع إبقاء الصفحة كاملة")
            auto->t("Hold still for automatic capture","ثبّت الهاتف للالتقاط التلقائي")
            else->t("Ready • tap Capture","جاهز • اضغط التقاط")
        }
        if(tracking!=0L && now-tracking>=1050)take()
    }
    private fun take(){
        val c=capture?:return
        if(busy||!hasWindowFocus())return
        busy=true;button.isEnabled=false
        hint.text=t("Straightening page…","جارٍ تسوية الصفحة…")
        val name=requireNotNull(intent.getStringExtra("output"))
        val file=File(File(cacheDir,"out"),name)
        c.takePicture(ImageCapture.OutputFileOptions.Builder(file).build(),executor,object:ImageCapture.OnImageSavedCallback{
            override fun onImageSaved(result:ImageCapture.OutputFileResults){setResult(RESULT_OK);finish()}
            override fun onError(e:ImageCaptureException){tracking=0;busy=false;button.isEnabled=true;auto=false;mode.text=t("Manual","يدوي");hint.text=t("Could not save. Try again.","تعذر الحفظ. حاول مجددًا.")}
        })
    }
    override fun onPause(){super.onPause();tracking=0}
    override fun onDestroy(){provider?.unbindAll();worker.shutdown();super.onDestroy()}
}
