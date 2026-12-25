package com.oldalexhub.paperrescuefill

import org.junit.*
import org.junit.Assert.*
import androidx.test.platform.app.InstrumentationRegistry
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import java.io.File
import android.graphics.Color

class DeviceTests {
 private val ins=InstrumentationRegistry.getInstrumentation()
 private val ctx=ins.targetContext
 private val v=Vault(ctx)
 private val p=Paper(v)
 private fun raw(n:String)=ins.context.assets.open(n).use{it.readBytes()}
 private fun evidence(name:String,data:ByteArray){File(ctx.filesDir,name).writeBytes(data)}
 private fun mark(kind:String,x:Int,y:Int,value:String,n:Int=0)=obj("type" to kind,"id" to id(),"page" to n,"x" to x,"y" to y,"w" to 165,"h" to 34,"size" to 16,"value" to value,"dirty" to true,"label" to "","role" to "")
 private fun export(d:Obj,edit:Boolean,name:String,pw:String=""):ByteArray{
    val result=p.export(obj("doc" to d,"password" to pw,"editable" to edit))
    return v.read(result.getString("file")).also{evidence(name+".pdf",it)}
 }
 @Before fun init(){PDFBoxResourceLoader.init(ctx);assertTrue(ctx.packageName.endsWith(".qa"))}
 @After fun close(){p.closeReader();v.close()}
 @Test fun migration(){
    android.database.sqlite.SQLiteDatabase.create(null as android.database.sqlite.SQLiteDatabase.CursorFactory?).use{db->
        db.execSQL("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT NOT NULL,created INTEGER,updated INTEGER,payload BLOB NOT NULL)")
        db.execSQL("INSERT INTO records VALUES('test','draft',1,2,x'0134')")
        v.onUpgrade(db,1,2)
        db.rawQuery("SELECT revision,payload FROM records WHERE id='test'",null).use{
            assertTrue(it.moveToFirst())
            assertEquals(1,it.getInt(0))
            assertArrayEquals(byteArrayOf(1,52),it.getBlob(1))
        }
    }
 }
 @Test fun encryption(){
    val secret="Synthetic school record".toByteArray()
    val k=v.blob(secret)
    assertArrayEquals(secret,v.read(k))
    val f=File(v.dir,k)
    val c=f.readBytes()
    assertFalse(String(c).contains("Synthetic"))
    c[c.lastIndex]=(c.last()+1).toByte()
    f.writeBytes(c)
    assertTrue(runCatching{v.read(k)}.isFailure)
    f.delete()
 }
 @Test fun pages(){
    val d=p.inspect(raw("rot.pdf"),"Rotations")
    for(i in 0..3)d.getJSONArray("marks").put(mark("highlight",40,50,"1",i))
    export(d,false,"rotation")
    val order=Arr()
    for(i in listOf(3,0,1,1))order.put(obj("id" to d.getString("id"),"page" to i,"rotate" to 90))
    val joined=p.arrange(listOf(d),order)
    evidence("joined.pdf",v.read(joined.getString("source")))
    assertEquals(4,joined.getJSONArray("pages").length())
 }
 @Test fun malformed(){assertTrue(runCatching{p.inspect(raw("bad.pdf"),"Invalid")}.isFailure)}
 @Test fun longDocument(){
    val d=p.inspect(raw("long.pdf"),"100")
    assertEquals(100,d.getJSONArray("pages").length())
    val b=p.render(v.read(d.getString("source")),99,320)
    assertEquals(320,b.width);b.recycle()
 }
 @Test fun cameraProcessing(){
    val scan=p.photo(raw("scan.jpg"))
    val d=p.scans(Arr().put(scan),"Fleet")
    val a=p.analyze(d,0)
    assertTrue(a.getString("ocr").contains("Driver",true))
    evidence("ocr.json",a.toString().toByteArray())
    val r=p.export(obj("doc" to d,"target" to 1))
    assertTrue(r.getLong("bytes")>1)
    val small=p.export(obj("doc" to d,"target" to 1024*1024))
    assertTrue(small.getLong("bytes") in 1..1048576L)
    evidence("compressed.pdf",v.read(r.getString("file")))
 }
 @Test fun school(){
    val original=raw("school.pdf")
    val d=p.inspect(original,"Field trip permission")
    val marks=d.getJSONArray("marks")
    assertEquals(8,marks.length())
    val mappings=mapOf("child" to "Child","grade" to "Child","guardian" to "Guardian","phone" to "Guardian","email" to "Guardian")
    for(m in marks.objects()){
        val k=m.getString("native")
        m.put("role",mappings[k]?:"").put("key",if(k in listOf("child","guardian"))"Name" else m.getString("label"))
    }
    marks.put(mark("sign",43,640,"").put("w",228).put("h",38).put("label","Guardian signature").put("required",true))
    val template=Obj(d.toString()).put("kind","template").put("id",id()).put("version",1)
    for(m in marks.objects()){
        val k=m.optString("native")
        val a=mapOf("child" to "Maya Ellis","grade" to "Grade 4","teacher" to "Jordan Lee","guardian" to "Taylor Ellis","phone" to "202-555-0143","email" to "taylor@example.org","permission" to "Yes","date" to "05/01/2026")
        if(k in a)m.put("value",a[k]).put("dirty",true)
        if(m.getString("type")=="sign")m.put("value","[[0.03,0.8,0.2,0.1,0.18,0.7,0.5,0.15,0.35,0.8,0.6,0.62,0.8,0.2,0.7,0.6,0.95,0.44]]")
    }
    marks.put(mark("text",40,600,"أهلاً Taylor 2026",1).put("w",300).put("h",55))
    val editable=export(d,true,"editable")
    PDDocument.load(editable).use{assertEquals("Maya Ellis",it.documentCatalog.acroForm.getField("child").valueAsString)}
    val flat=export(d,false,"flat")
    PDDocument.load(flat).use{assertTrue(it.documentCatalog.acroForm?.fields.isNullOrEmpty())}
    val b=Obj(template.toString()).put("kind","draft").put("id",id())
    b.getJSONArray("marks").objects().forEach{m->when(m.optString("native")){
        "child"->m.put("value","Noah Ellis").put("dirty",true)
        "guardian"->m.put("value","Taylor Ellis").put("dirty",true)
    }}
    export(b,true,"second")
    assertArrayEquals(original,v.read(b.getString("source")))
    val priv=export(b,false,"protected","qa-Only-023")
    assertTrue(runCatching{PDDocument.load(priv,"incorrect").close()}.isFailure)
    PDDocument.load(priv,"qa-Only-023").close()
 }
 @Test fun boundaries(){
    val results=Arr()
    for(sample in Arr(String(raw("corners.json"))).objects()){
        val name=sample.getString("name")
        val bitmap=android.graphics.BitmapFactory.decodeStream(raw("$name.jpg").inputStream())
        val d=Scanner.detect(bitmap)
        bitmap.recycle()
        val error=d.points.indices.maxOf{kotlin.math.abs(d.points[it]-sample.getJSONArray("points").getDouble(it))}
        results.put(obj("name" to name,"found" to d.found,"quality" to d.quality,"maxError" to error))
    }
    evidence("edges.json",results.toString().toByteArray())
    results.objects().forEach{
        val name=it.getString("name")
        if(name=="full")assertFalse(name,it.getBoolean("found"))
        else {
            assertTrue(name,it.getBoolean("found"))
            assertTrue(name,it.getDouble("maxError")<.035)
        }
        if(name=="blur"||name=="glare")assertEquals(name,it.getString("quality"))
    }
 }
 @Test fun restrictions(){
    for(n in listOf("signed","xfa")){
        val d=p.inspect(raw("$n.pdf"),n)
        assertTrue(n,d.getBoolean("locked"))
        assertTrue(runCatching{p.compose(d)}.isFailure)
    }
    assertTrue(p.inspect(raw("prepopulated.pdf"),"existing").getBoolean("filled"))
    assertTrue(runCatching{p.inspect(raw("restricted.pdf"),"restricted","reader")}.isFailure)
 }
 @Test fun widgets(){
    val d=p.inspect(raw("choices.pdf"),"Widgets")
    val m=d.getJSONArray("marks").objects()
    assertTrue(m.first{it.optString("native")=="reference"}.getBoolean("readonly"))
    assertEquals(2,m.count{it.optString("type")=="radio"})
    for(f in m)when(f.optString("native")){
        "vehicle"->f.put("value","Truck").put("dirty",true)
        "inspection"->f.put("value","Fail").put("dirty",true)
        "notes"->f.put("value","Line one\nLine two").put("dirty",true)
    }
    val image=p.photo(raw("transparent.png"))
    d.getJSONArray("marks").put(mark("image",100,540,image.getString("ref")))
    export(d,true,"widgets")
    export(d,false,"widgetFlat")
    val copies=p.arrange(listOf(d),Arr().put(obj("id" to d.getString("id"),"page" to 0)).put(obj("id" to d.getString("id"),"page" to 0)))
    evidence("combined.pdf",v.read(copies.getString("source")))
 }
 @Test fun cancellationAndLimits(){
    val d=p.inspect(raw("flat.pdf"),"Fleet")
    d.getJSONArray("marks").put(mark("text",590,10,"Overflows"))
    assertTrue(runCatching{p.compose(d)}.isFailure)
    p.cancelled=true
    assertTrue(runCatching{p.export(obj("doc" to d))}.isFailure)
 }
 @Test fun timings(){
    val start=System.nanoTime()
    val data=raw("school.pdf")
    val d=p.inspect(data,"Timing")
    val source=d.getString("source")
    p.renderRef(source,0,1200).recycle()
    val first=System.nanoTime()
    for(i in 1..16)p.renderRef(source,i%2,1200).recycle()
    val pages=System.nanoTime()
    p.export(obj("doc" to d))
    val end=System.nanoTime()
    evidence("times.json",obj("bytes" to data.size,"importAndFirstMs" to (first-start)/1000000,"pageMs" to (pages-first)/16000000.0,"exportMs" to (end-pages)/1000000).toString().toByteArray())
 }
 @Test fun benchmark(){
    val d=p.inspect(raw("heldout.pdf"),"Recognition test")
    val results=Arr()
    for(n in 0 until 20)results.put(p.analyze(d,n))
    evidence("observations.json",results.toString().toByteArray())
 }
 @Test fun seed(){
    if(InstrumentationRegistry.getArguments().getString("seed")!="yes")return
    if(v.all().objects().any{it.optString("id")=="school-example"})return
    for((name,role) in listOf("Taylor Ellis" to "Guardian","Maya Ellis" to "Child","Noah Ellis" to "Child")){
        val a=Arr().put(Arr(listOf("Name",name)))
        if(role=="Guardian")a.put(Arr(listOf("Phone","202-555-0143"))).put(Arr(listOf("Email address","taylor@example.org")))
        else a.put(Arr(listOf("Grade",if(name.startsWith("Maya"))"Grade 4" else "Grade 2")))
        v.write(obj("kind" to "profile","id" to id(),"name" to name,"role" to role,"category" to "person","fields" to a,"updated" to System.currentTimeMillis()))
    }
    val flat=p.inspect(raw("flat.pdf"),"Vehicle inspection")
    v.write(flat)
    v.write(Obj(flat.toString()).put("kind","template").put("id",id()))
    val d=p.inspect(raw("school.pdf"),"Field trip permission").put("id","school-example")
    val marks=d.getJSONArray("marks")
    marks.put(mark("sign",42,639,"").put("w",238).put("h",40).put("required",true).put("label","Guardian signature"))
    marks.objects().forEach{m->
        val k=m.optString("native")
        m.put("role",when(k){"child","grade"->"Child";"guardian","email","phone"->"Guardian";else->""}).put("key",if(k=="child"||k=="guardian")"Name" else m.optString("label"))
    }
    v.write(Obj(d.toString()).put("id",id()).put("kind","template"))
    marks.objects().forEach{m->
        val a=mapOf("child" to "Maya Ellis","grade" to "Grade 4","teacher" to "Jordan Lee","guardian" to "Taylor Ellis","phone" to "202-555-0143","email" to "taylor@example.org","permission" to "Yes")
        a[m.optString("native")]?.let{m.put("value",it).put("dirty",true)}
    }
    v.write(d)
 }
}
