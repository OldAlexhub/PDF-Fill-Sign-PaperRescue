package com.oldalexhub.paperrescuefill

import android.app.*
import android.content.*
import android.net.Uri
import android.graphics.*
import android.os.*
import android.print.*
import android.provider.*
import android.view.WindowManager
import android.widget.FrameLayout
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.*
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import java.io.*
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class PaperPackage:ReactPackage{
    private val ads:Placement=PlacementImpl()
    override fun createNativeModules(reactContext:ReactApplicationContext)=listOf<NativeModule>(Workspace(reactContext,ads))
    override fun createViewManagers(reactContext:ReactApplicationContext)=listOf(InkManager(),object:SimpleViewManager<FrameLayout>(){
        override fun getName()="WorkspaceBanner"
        override fun createViewInstance(c:ThemedReactContext)=object:FrameLayout(c){
            private val relayout=Runnable {
                if(width>0 && height>0 && isAttachedToWindow){
                    val exact=android.view.View.MeasureSpec.EXACTLY
                    measure(android.view.View.MeasureSpec.makeMeasureSpec(width,exact),android.view.View.MeasureSpec.makeMeasureSpec(height,exact))
                    layout(left,top,right,bottom)
                }
            }
            override fun requestLayout(){
                super.requestLayout()
                if(isAttachedToWindow){removeCallbacks(relayout);post(relayout)}
            }
            override fun onAttachedToWindow(){super.onAttachedToWindow();ads.attach(this)}
            override fun onDetachedFromWindow(){ads.detach(this);super.onDetachedFromWindow()}
        }
    })
}
@Suppress("DEPRECATION")
class Workspace(private val ctx:ReactApplicationContext,private val ads:Placement):ReactContextBaseJavaModule(ctx),LifecycleEventListener{
    private val worker=Executors.newSingleThreadExecutor()
    private val vault=Vault(ctx)
    private val paper=Paper(vault)
    private val main=Handler(Looper.getMainLooper())
    private val exporting=AtomicBoolean()
    private var pending:((Uri?)->Unit)?=null
    private var incoming:Uri?=null
    private var camera:File?=null
    private var retry:ByteArray?=null
    private var retryTitle=""
    @Volatile private var successful=""
    @Volatile private var completedJob=""
    private var lastPaused=0L
    private val prefs=ctx.getSharedPreferences("security",0)
    @Volatile private var unlocked=!prefs.getBoolean("lock",false)
    private fun activity()=ctx.currentActivity?:error("BACKGROUND")
    private fun send(event:String,value:Any?=null){if(ctx.hasActiveReactInstance())ctx.emitDeviceEvent(event,value)}
    private fun accept(i:Intent?){
        val uri=when(i?.action){
            Intent.ACTION_VIEW->i.data
            Intent.ACTION_SEND->i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
            else->null
        }
        if(uri?.scheme=="content" && uri.authority!=ctx.packageName+".files"){
            incoming=uri
            send("incoming")
        }
    }
    private val events=object:BaseActivityEventListener(){
        override fun onNewIntent(intent:Intent){accept(intent)}
        override fun onActivityResult(activity:Activity,requestCode:Int,resultCode:Int,data:Intent?){
            if(requestCode!=9231)return
            val callback=pending?:return
            pending=null
            val tmp=camera
            camera=null
            if(resultCode==Activity.RESULT_FIRST_USER && tmp!=null){
                tmp.delete()
                pending=callback
                try{activity.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),9231)}
                catch(_:Exception){pending=null;callback(null)}
                return
            }
            if(resultCode==Activity.RESULT_OK)callback(tmp?.let{Uri.fromFile(it)}?:data?.data?:Uri.EMPTY)
            else{tmp?.delete();callback(null)}
        }
    }
    init{
        PDFBoxResourceLoader.init(ctx)
        paper.progress={send("progress",it)}
        ctx.addActivityEventListener(events)
        ctx.addLifecycleEventListener(this)
        main.post{accept(ctx.currentActivity?.intent)}
        worker.execute{vault.clearCache();runCatching{vault.collectUnused()}}
    }
    override fun getName()="Paper"
    private fun secure(){
        ctx.currentActivity?.window?.let{
            if(!unlocked || prefs.getBoolean("secure",false))it.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            else it.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }
    override fun onHostResume(){
        if(lastPaused!=0L && prefs.getBoolean("lock",false) && pending==null && SystemClock.elapsedRealtime()-lastPaused>=prefs.getLong("timeout",0)){
            unlocked=false;send("locked")
        }
        secure()
        ads.active(unlocked)
    }
    override fun onHostPause(){
        lastPaused=SystemClock.elapsedRealtime()
        worker.execute{paper.closeReader()}
        if(prefs.getBoolean("lock",false))ctx.currentActivity?.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        ads.active(false)
    }
    override fun onHostDestroy(){ads.close()}
    override fun invalidate(){worker.execute{paper.closeReader();vault.close()};worker.shutdown();ctx.removeActivityEventListener(events);ctx.removeLifecycleEventListener(this);super.invalidate()}
    private fun resolve(p:Promise,value:Any?=true){p.resolve(obj("result" to value).toString())}
    private fun fail(p:Promise,e:Throwable){
        val code=when(e){
            is InvalidPasswordException->"PASSWORD"
            is SecurityException->"ACCESS"
            is android.database.sqlite.SQLiteFullException->"SPACE"
            is OutOfMemoryError->"SIZE"
            else->e.message?.takeIf{it.matches(Regex("[A-Z_]{2,18}"))}?:"FAILED"
        }
        p.reject(code,code)
    }
    private fun background(p:Promise,op:()->Any){
        worker.execute{try{paper.cancelled=false;resolve(p,op())}catch(e:Throwable){fail(p,e)}}
    }
    private fun launch(i:Intent,p:Promise,cb:(Uri)->Unit){
        check(pending==null){"BUSY"}
        pending={uri->if(uri==null)p.reject("CANCEL","CANCEL") else try{cb(uri)}catch(e:Throwable){fail(p,e)}}
        try{activity().startActivityForResult(i,9231)}catch(e:Exception){pending=null;camera=null;throw e}
    }
    private fun read(uri:Uri,p:Promise,asImage:Boolean){
        background(p){
            require(uri.scheme=="content" || (uri.scheme=="file" && File(requireNotNull(uri.path)).parentFile==vault.out)){"ACCESS"}
            val cr=ctx.contentResolver
            val name=if(uri.scheme=="content")runCatching{cr.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME),null,null,null)?.use{if(it.moveToFirst())it.getString(0) else null}}.getOrNull()else null
            val data=try{cr.openInputStream(uri)!!.bounded()}finally{if(uri.scheme=="file")File(uri.path!!).delete()}
            if(asImage || cr.getType(uri)?.startsWith("image/")==true)paper.photo(data)
            else {
                retryTitle=name?.substringBeforeLast(".")?:"Document"
                try{paper.inspect(data,retryTitle)}catch(e:InvalidPasswordException){retry=data;throw e}
            }
        }
    }
    private fun fileUri(file:File)=FileProvider.getUriForFile(ctx,ctx.packageName+".files",file)
    private fun mime(o:Obj)=when(o.optString("ext")){"jpg"->"image/jpeg";"png"->"image/png";else->"application/pdf"}
    private fun save(uri:Uri,o:Obj):String{
        val data=vault.read(o.getString("file"))
        val cr=ctx.contentResolver
        try{cr.openOutputStream(uri,"wt")!!.use{it.write(data);it.flush()}}
        catch(e:Exception){runCatching{DocumentsContract.deleteDocument(cr,uri)};throw e}
        val match=runCatching{cr.openInputStream(uri)!!.bounded(100*1024*1024).contentEquals(data)}.getOrNull()
        if(match==false){runCatching{DocumentsContract.deleteDocument(cr,uri)};error("VERIFY")}
        if(match==true){successful=o.getString("id");completedJob=o.optString("job",successful)}
        return if(match==true)"verified" else "uncertain"
    }
    private fun printPdf(o:Obj){
        val manager=activity().getSystemService(PrintManager::class.java)
        manager.print("PaperRescue",object:PrintDocumentAdapter(){
            override fun onLayout(old:PrintAttributes?,new:PrintAttributes?,cancel:CancellationSignal,cb:LayoutResultCallback,extras:Bundle?){
                if(cancel.isCanceled)cb.onLayoutCancelled()else cb.onLayoutFinished(PrintDocumentInfo.Builder("PaperRescue.pdf").setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(),true)
            }
            override fun onWrite(ranges:Array<out PageRange>,out:ParcelFileDescriptor,cancel:CancellationSignal,cb:WriteResultCallback){
                worker.execute{
                    try{ParcelFileDescriptor.AutoCloseOutputStream(out).use{it.write(vault.read(o.getString("file")))}
                        if(cancel.isCanceled)cb.onWriteCancelled()else cb.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                    }catch(_:Exception){cb.onWriteFailed(null)}
                }
            }
        },null)
    }
    private fun runTask(cmd:String,o:Obj):Any=when(cmd){
        "load"->vault.all()
        "store"->{vault.write(o);true}
        "erase"->{paper.closeReader();vault.purge(o.getString("id"));if(o.getString("id")=="*"){prefs.edit().clear().apply();ctx.getSharedPreferences("frequency",0).edit().clear().apply();retry=null};true}
        "cache"->vault.cacheSize()
        "clean"->{vault.clearCache();true}
        "password"->paper.inspect(retry?:error("CANCEL"),retryTitle,o.getString("password")).also{retry=null}
        "forget"->{retry=null;true}
        "tile"->paper.tile(paper.renderRef(o.getString("source"),o.optInt("page"),o.optInt("width",1200)))
        "photoTile"->paper.tile(BitmapFactory.decodeStream(vault.read(o.getString("ref")).inputStream()))
        "correct"->paper.tile(paper.correct(o))
        "scan"->paper.scans(o.getJSONArray("photos"),o.getString("title"))
        "ocr"->paper.analyze(o.getJSONObject("doc"),o.getInt("page"))
        "arrange"->paper.arrange(o.getJSONArray("docs").objects(),o.getJSONArray("order"))
        "export"->paper.export(o)
        "raster"->{
            val b=paper.render(paper.compose(o.getJSONObject("doc")),o.optInt("page"),2200)
            val raw=ByteArrayOutputStream().use{b.compress(if(o.getString("ext")=="png")Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG,94,it);it.toByteArray()}
            b.recycle()
            obj("file" to vault.blob(raw),"id" to id(),"ext" to o.getString("ext"),"bytes" to raw.size,"before" to raw.size)
        }
        else->error("COMMAND")
    }
    @ReactMethod fun request(cmd:String,json:String,p:Promise){
        if(cmd=="cancel"){paper.cancelled=true;resolve(p);return}
        main.post{
            try{
                val o=Obj(json)
                if(cmd=="status"){resolve(p,obj("locked" to !unlocked,"pending" to (incoming!=null),"privacy" to ads.privacy()));return@post}
                if(cmd=="auth"){
                    val km=activity().getSystemService(KeyguardManager::class.java)
                    val i=km.createConfirmDeviceCredentialIntent("PaperRescue",null)?:error("CREDENTIAL")
                    launch(i,p){unlocked=true;lastPaused=0;secure();ads.active(true);resolve(p)}
                    return@post
                }
                check(unlocked){"LOCKED"}
                when(cmd){
                    "start"->{ads.start(activity()){send("placement")};resolve(p)}
                    "height"->resolve(p,ads.height(o.optInt("width")))
                    "privacy"->{ads.options(activity());resolve(p)}
                    "done"->{if(successful.isNotEmpty() && successful==o.optString("id")){ads.finished(activity(),completedJob);successful=""};resolve(p)}
                    "security"->{prefs.edit().putBoolean("lock",o.optBoolean("lock")).putLong("timeout",o.optLong("timeout")).putBoolean("secure",o.optBoolean("secure")).apply();secure();resolve(p)}
                    "incoming"->{val uri=incoming?:error("CANCEL");incoming=null;read(uri,p,false)}
                    "pick","photo"->launch(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(if(cmd=="photo")"image/*" else "application/pdf"),p){read(it,p,cmd=="photo")}
                    "camera"->{
                        val f=File.createTempFile("camera",".jpg",vault.out)
                        camera=f
                        launch(Intent(activity(),CaptureActivity::class.java).putExtra("output",f.name).putExtra("ar",o.optBoolean("ar")),p){read(it,p,true)}
                    }
                    "save"->launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime(o)).putExtra(Intent.EXTRA_TITLE,o.getString("name")),p){uri->background(p){save(uri,o)}}
                    "share"->{
                        worker.execute{
                            try{
                                val file=File(vault.out,id()+"."+o.optString("ext","pdf").filter{it.isLetter()})
                                file.writeBytes(vault.read(o.getString("file")))
                                val intent=Intent.createChooser(Intent(Intent.ACTION_SEND).setType(mime(o)).putExtra(Intent.EXTRA_STREAM,fileUri(file)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),null)
                                main.post{try{activity().startActivity(intent);resolve(p)}catch(e:Exception){fail(p,e)}}
                            }catch(e:Throwable){fail(p,e)}
                        }
                    }
                    "print"->{printPdf(o);resolve(p)}
                    "export","arrange","raster"->{
                        check(exporting.compareAndSet(false,true)){"BUSY"}
                        background(p){try{runTask(cmd,o)}finally{exporting.set(false)}}
                    }
                    else->background(p){runTask(cmd,o)}
                }
            }catch(e:Throwable){fail(p,e)}
        }
    }
}
