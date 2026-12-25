package com.oldalexhub.paperrescuefill

import android.graphics.*
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.text.*
import java.io.*
import com.tom_roush.pdfbox.cos.*
import com.tom_roush.pdfbox.pdmodel.*
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle
import com.tom_roush.pdfbox.pdmodel.font.PDType1Font
import com.tom_roush.pdfbox.pdmodel.graphics.image.*
import com.tom_roush.pdfbox.pdmodel.interactive.annotation.*
import com.tom_roush.pdfbox.pdmodel.interactive.form.*
import com.tom_roush.pdfbox.pdmodel.encryption.*
import com.tom_roush.pdfbox.text.PDFTextStripper
import com.tom_roush.pdfbox.util.Matrix as PdfMatrix
import kotlin.math.*

fun PDPage.geo()=cropBox.let{Geometry(it.lowerLeftX,it.lowerLeftY,it.width,it.height,rotation,userUnit)}
fun PDDocument.bytes()=ByteArrayOutputStream().use{save(it);it.toByteArray()}
fun PDRectangle.coords()=Arr(listOf(lowerLeftX,lowerLeftY,upperRightX,upperRightY))
fun PDDocument.restricted():Boolean {
    val f=documentCatalog.getAcroForm(null)
    return signatureDictionaries.isNotEmpty() || f?.hasXFA()==true || documentCatalog.cosObject.containsKey(COSName.PERMS) ||
      !currentAccessPermission.canModify() || !currentAccessPermission.canFillInForm() || !currentAccessPermission.canExtractContent()
}
fun PDDocument.sanitize(){
    documentCatalog.cosObject.apply{removeItem(COSName.OPEN_ACTION);removeItem(COSName.AA);removeItem(COSName.NAMES)}
    for(page in pages){
        page.cosObject.removeItem(COSName.AA)
        page.annotations.forEach{it.cosObject.removeItem(COSName.A);it.cosObject.removeItem(COSName.AA)}
    }
    documentCatalog.getAcroForm(null)?.fieldTree?.forEach{it.cosObject.removeItem(COSName.AA)}
}
class Paper(val v:Vault){
    @Volatile var cancelled=false
    var progress:(Int)->Unit={}
    fun tick(p:Int){check(!cancelled){"CANCEL"};progress(p)}
    fun inspect(raw:ByteArray,title:String,password:String=""):Obj{
        require(raw.size>=8 && String(raw,0,min(1024,raw.size),Charsets.ISO_8859_1).contains("%PDF-")){"PDF"}
        PDDocument.load(raw,password).use{d->
            require(d.numberOfPages in 1..300){"SIZE"}
            val locked=d.restricted()
            require(!locked || !d.isEncrypted){"RESTRICTED"}
            val pages=Arr()
            val marks=Arr()
            val refs=mutableMapOf<COSDictionary,Int>()
            val annotations=mutableMapOf<COSDictionary,Int>()
            val stripper=PDFTextStripper()
            for((n,p) in d.pages.withIndex()){
                tick(n*90/d.numberOfPages)
                refs[p.cosObject]=n
                p.annotations.forEach{annotations[it.cosObject]=n}
                val g=p.geo()
                val text=if(locked)"" else runCatching{stripper.startPage=n+1;stripper.endPage=n+1;stripper.getText(d).take(12000)}.getOrDefault("")
                pages.put(obj("id" to id(),"w" to g.width,"h" to g.height,"crop" to p.cropBox.coords(),"media" to p.mediaBox.coords(),"rot" to g.r,"unit" to g.u,"text" to text,"index" to n))
            }
            var filled=d.document.trailer.containsKey(COSName.PREV) || d.pages.any{page->page.annotations.any{it !is PDAnnotationWidget && it !is PDAnnotationLink}}
            if(!locked)d.documentCatalog.getAcroForm(null)?.fieldTree?.forEach{f->
                if(f !is PDTerminalField)return@forEach
                val kind=when(f){is PDTextField->"text";is PDCheckBox->"check";is PDRadioButton->"radio";is PDChoice->"choice";is PDSignatureField->"sign";else->return@forEach}
                val value=when(f){is PDChoice->f.value.firstOrNull().orEmpty();is PDSignatureField->"";else->f.valueAsString.orEmpty()}.let{if(f is PDButton && it=="Off")"" else it}
                if(value.isNotEmpty() || f.cosObject.containsKey(COSName.DV) && !f.cosObject.getString(COSName.DV).isNullOrBlank())filled=true
                for(widget in f.widgets){
                    val n=annotations[widget.cosObject]?:refs[widget.page?.cosObject]?:continue
                    val box=widget.rectangle?:continue
                    val g=d.getPage(n).geo()
                    val (x,y)=g.view(box.lowerLeftX,box.lowerLeftY)
                    val (x2,y2)=g.view(box.upperRightX,box.upperRightY)
                    val on=widget.appearance?.normalAppearance?.takeIf{it.isSubDictionary}?.subDictionary?.keys?.firstOrNull{it.name!="Off"}?.name?:"Yes"
                    marks.put(obj("id" to id(),"page" to n,"x" to min(x,x2),"y" to min(y,y2),"w" to abs(x-x2),"h" to abs(y-y2),"type" to kind,"native" to f.fullyQualifiedName,"label" to (f.alternateFieldName?:f.fullyQualifiedName),"value" to value,"on" to on,"readonly" to f.isReadOnly,"required" to f.isRequired,"options" to Arr(if(f is PDChoice)f.optionsExportValues else emptyList<String>()),"role" to "","size" to 13,"origin" to "PDF","multi" to (f is PDTextField && f.isMultiline)))
                }
            }
            val original=v.blob(raw)
            val src=if(d.isEncrypted){d.isAllSecurityToBeRemoved=true;v.blob(d.bytes())}else original
            return obj("id" to id(),"kind" to "draft","source" to src,"original" to original,"digest" to digest(raw),"title" to title.take(150),"pages" to pages,"marks" to marks,"locked" to locked,"filled" to filled,"page" to 0,"bytes" to raw.size,"updated" to System.currentTimeMillis(),"created" to System.currentTimeMillis())
        }
    }
    private var reader:PdfRenderer?=null
    private var key=""
    fun closeReader(){reader?.close();reader=null;key=""}
    fun renderRef(source:String,index:Int,width:Int):Bitmap {
        if(key!=source || reader==null){
            closeReader()
            val tmp=File.createTempFile("view",".pdf",v.tiles)
            try{
                tmp.writeBytes(v.read(source))
                val fd=ParcelFileDescriptor.open(tmp,ParcelFileDescriptor.MODE_READ_ONLY)
                reader=try{PdfRenderer(fd)}catch(e:Throwable){fd.close();throw e}
                key=source
            }finally{tmp.delete()}
        }
        return reader!!.openPage(index).use{p->bitmap(p,width)}
    }
    private fun bitmap(p:PdfRenderer.Page,width:Int):Bitmap{
        val scale=min(width.coerceIn(64,3072).toFloat()/p.width,3200f/p.height)
        val b=Bitmap.createBitmap(max(1,(p.width*scale).roundToInt()),max(1,(p.height*scale).roundToInt()),Bitmap.Config.ARGB_8888)
        b.eraseColor(Color.WHITE)
        p.render(b,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        return b
    }
    fun render(data:ByteArray,index:Int,width:Int):Bitmap{
        val file=File.createTempFile("page",".pdf",v.tiles)
        try {
            file.writeBytes(data)
            val fd=ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY)
            file.delete()
            fd.use{PdfRenderer(it).use{reader->reader.openPage(index).use{p->
                return bitmap(p,width)
            }}}
        }finally{file.delete()}
    }
    fun tile(b:Bitmap):String{
        val file=File(v.tiles,id()+".png")
        file.outputStream().use{check(b.compress(Bitmap.CompressFormat.PNG,100,it))}
        b.recycle()
        v.tiles.listFiles()?.filter{it.extension=="png"}?.sortedByDescending{it.lastModified()}?.drop(28)?.forEach{it.delete()}
        return android.net.Uri.fromFile(file).toString()
    }
    private val arabic by lazy { Typeface.createFromAsset(v.ctx.assets,"fonts/PaperArabic.ttf") }
    private fun paint(d:PDDocument,s:PDPageContentStream,m:Obj,w:Float,h:Float){
        val kind=m.getString("type")
        val text=m.optString("value")
        if(text.isEmpty())return
        val color=Color.parseColor(m.optString("color","#123D69"))
        val rgb=intArrayOf(Color.red(color),Color.green(color),Color.blue(color))
        val size=m.optDouble("size",13.0).toFloat().coerceIn(5f,100f)
        val align=m.optString("align","left")
        if(kind in listOf("text","date","initial","choice") && text.all{it.code in 32..126}){
            val font=PDType1Font.HELVETICA
            val fit=min(size,min((w-2)*1000/font.getStringWidth(text).coerceAtLeast(1f),h*.84f))
            if(fit>=5){
                val tw=font.getStringWidth(text)*fit/1000
                val x=when(align){"right"->w-tw-1;"center"->(w-tw)/2;else->1f}
                s.beginText();s.setNonStrokingColor(rgb[0],rgb[1],rgb[2]);s.setFont(font,fit)
                s.newLineAtOffset(x,(h-fit*.72f)/2);s.showText(text);s.endText()
                return
            }
        }
        if(kind=="image"){
            s.drawImage(PDImageXObject.createFromByteArray(d,v.read(text),"photo"),0f,0f,w,h)
            return
        }
        val z=min(4f,2048f/max(w,h))
        val bitmap=Bitmap.createBitmap(ceil(w*z).toInt().coerceAtLeast(1),ceil(h*z).toInt().coerceAtLeast(1),Bitmap.Config.ARGB_8888)
        val c=Canvas(bitmap)
        val p=TextPaint(Paint.ANTI_ALIAS_FLAG).apply{this.color=color;strokeWidth=2*z;strokeCap=Paint.Cap.ROUND}
        val a=w*z;val b=h*z
        when(kind){
            "highlight"->c.drawColor(0x66FFCD37)
            "radio"->c.drawCircle(a/2,b/2,min(a,b)*.36f,p)
            "check"->{c.drawLine(a*.15f,b*.52f,a*.4f,b*.8f,p);c.drawLine(a*.4f,b*.8f,a*.88f,b*.17f,p)}
            "cross"->{c.drawLine(4f,4f,a-4,b-4,p);c.drawLine(4f,b-4,a-4,4f,p)}
            "sign","draw"->{
                val strokes=Arr(text)
                for(i in 0 until strokes.length()){
                    val line=strokes.getJSONArray(i)
                    for(j in 2 until line.length() step 2)c.drawLine(line.getDouble(j-2).toFloat()*a,line.getDouble(j-1).toFloat()*b,line.getDouble(j).toFloat()*a,line.getDouble(j+1).toFloat()*b,p)
                }
            }
            else->{
                p.typeface=arabic
                p.textSize=size*z
                fun layout()=StaticLayout.Builder.obtain(text,0,text.length,p,a.toInt().coerceAtLeast(1)).setIncludePad(false)
                    .setAlignment(when(align){"center"->Layout.Alignment.ALIGN_CENTER;"right"->Layout.Alignment.ALIGN_OPPOSITE;else->Layout.Alignment.ALIGN_NORMAL}).build()
                var l=layout()
                while(l.height>b && p.textSize>5*z){p.textSize-=z*.5f;l=layout()}
                require(l.height<=b+1){"OVERFLOW"}
                c.translate(0f,(b-l.height)/2)
                l.draw(c)
            }
        }
        s.drawImage(LosslessFactory.createFromImage(d,bitmap),0f,0f,w,h)
        bitmap.recycle()
    }
    private fun applyFields(d:PDDocument,marks:List<Obj>,flat:Boolean){
        val form=d.documentCatalog.getAcroForm(null)
        if(form!=null){
            for(m in marks.filter{it.has("native") && it.optBoolean("dirty")}.distinctBy{it.getString("native")}){
                val f=form.getField(m.getString("native"))?:error("FIELD")
                check(!f.isReadOnly){"FIELD"}
                val value=m.optString("value")
                when(f){
                    is PDSignatureField->continue
                    is PDButton->f.setValue(value.ifEmpty{"Off"})
                    else->{
                        f.cosObject.setString(COSName.V,value)
                        f.cosObject.removeItem(COSName.I)
                        for(widget in f.widgets){
                            val b=widget.rectangle?:continue
                            val ap=PDAppearanceStream(d)
                            ap.resources=PDResources()
                            ap.bBox=PDRectangle(b.width,b.height)
                            PDPageContentStream(d,ap).use{paint(d,it,m,b.width,b.height)}
                            widget.appearance=PDAppearanceDictionary().apply{setNormalAppearance(ap)}
                        }
                    }
                }
            }
            form.setNeedAppearances(false)
            if(flat)form.flatten()
        }
        for((n,page) in d.pages.withIndex()){
            val additions=marks.filter{it.getInt("page")==n && (!it.has("native") || it.optString("type")=="sign") && it.optString("value").isNotEmpty()}
            if(additions.isEmpty())continue
            val g=page.geo()
            PDPageContentStream(d,page,PDPageContentStream.AppendMode.APPEND,true,true).use{s->
                for(m in additions){
                    val (x,y,w,h)=listOf(m.f("x"),m.f("y"),m.f("w"),m.f("h"))
                    require(w>0 && h>0 && x>=-.1 && y>=-.1 && x+w<=g.width+.1 && y+h<=g.height+.1){"OVERFLOW"}
                    val a=g.matrix(x,y,h)
                    s.saveGraphicsState()
                    s.transform(PdfMatrix(a[0],a[1],a[2],a[3],a[4],a[5]))
                    paint(d,s,m,w,h)
                    s.restoreGraphicsState()
                }
            }
        }
    }
    fun compose(doc:Obj,flat:Boolean=true):ByteArray{
        val raw=v.read(doc.getString("source"))
        PDDocument.load(raw).use{d->
            require(!d.restricted()){"RESTRICTED"}
            d.sanitize()
            applyFields(d,doc.getJSONArray("marks").objects(),flat)
            return d.bytes()
        }
    }
    fun arrange(docs:List<Obj>,order:Arr):Obj{
        require(order.length() in 1..300){"SIZE"}
        val sources=mutableMapOf<String,PDDocument>()
        try{
            PDDocument().use{out->
                for((i,item) in order.objects().withIndex()){
                    tick(i*90/order.length())
                    val k=item.getString("id")
                    val src=sources.getOrPut(k){PDDocument.load(compose(docs.first{it.getString("id")==k}))}
                    val old=src.getPage(item.getInt("page"))
                    val p=out.importPage(old)
                    p.resources=old.resources
                    p.rotation=(old.rotation+item.optInt("rotate"))%360
                    // Keep ordinary, non-active annotations on the imported page.
                }
                return inspect(out.bytes(),docs.first().getString("title")+" · "+out.numberOfPages).put("derived",true)
            }
        }finally{sources.values.forEach{it.close()}}
    }
    fun export(o:Obj):Obj{
        val doc=o.getJSONObject("doc")
        val pass=o.optString("password")
        val target=o.optLong("target")
        tick(10)
        var data=compose(doc,!o.optBoolean("editable"))
        val before=data.size
        if(target>0 && data.size>target){
            val original=data
            for((i,q) in listOf(.8f,.58f,.37f).withIndex()){
                tick(25+i*18)
                PDDocument.load(original).use{d->
                    for(page in d.pages){
                        val res=page.resources?:continue
                        for(name in res.xObjectNames.toList()){
                            val im=res.getXObject(name) as? PDImageXObject?:continue
                            if(im.width.toLong()*im.height !in 250000L..10000000L || im.softMask!=null || im.isStencil || im.mask!=null)continue
                            val b=im.image?:continue
                            res.put(name,JPEGFactory.createFromImage(d,b,q))
                        }
                    }
                    val attempt=d.bytes()
                    if(attempt.size<data.size)data=attempt
                }
                if(data.size<=target)break
            }
        }
        tick(84)
        val preview=if(pass.isNotEmpty())v.blob(data) else ""
        if(pass.isNotEmpty())PDDocument.load(data).use{d->
            d.protect(StandardProtectionPolicy(id(),pass,AccessPermission()).apply{encryptionKeyLength=256;isPreferAES=true})
            data=d.bytes()
        }
        PDDocument.load(data,pass).use{require(it.numberOfPages==doc.getJSONArray("pages").length()){"VERIFY"}}
        val ref=v.blob(data)
        tick(100)
        return obj("id" to id(),"job" to digest((doc.getString("id")+":"+doc.optInt("revision")).toByteArray()),"file" to ref,"preview" to preview.ifEmpty{ref},"bytes" to data.size,"before" to before,"protected" to pass.isNotEmpty(),"ext" to "pdf")
    }
}
