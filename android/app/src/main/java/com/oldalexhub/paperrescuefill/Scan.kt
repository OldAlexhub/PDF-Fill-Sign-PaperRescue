package com.oldalexhub.paperrescuefill

import android.graphics.*
import androidx.exifinterface.media.ExifInterface
import java.io.*
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.tom_roush.pdfbox.pdmodel.*
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle
import com.tom_roush.pdfbox.pdmodel.graphics.image.JPEGFactory
import kotlin.math.*

private fun Bitmap.jpeg()=ByteArrayOutputStream().use{check(compress(Bitmap.CompressFormat.JPEG,94,it));it.toByteArray()}
fun Paper.photo(raw:ByteArray):Obj{
    val options=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    BitmapFactory.decodeByteArray(raw,0,raw.size,options)
    require(options.outWidth.toLong()*options.outHeight in 1..150000000L && options.outWidth>0){"IMAGE"}
    options.inJustDecodeBounds=false
    while(max(options.outWidth,options.outHeight)/options.inSampleSize.coerceAtLeast(1)>3000) options.inSampleSize=options.inSampleSize.coerceAtLeast(1)*2
    val b=BitmapFactory.decodeByteArray(raw,0,raw.size,options)?:error("IMAGE")
    val exif=ExifInterface(raw.inputStream())
    val mat=Matrix().apply{if(exif.isFlipped)postScale(-1f,1f);postRotate(exif.rotationDegrees.toFloat())}
    val im=Bitmap.createBitmap(b,0,0,b.width,b.height,mat,true)
    if(im!==b)b.recycle()
    val detection=Scanner.detect(im)
    val ref=v.blob(if(im.hasAlpha())ByteArrayOutputStream().use{im.compress(Bitmap.CompressFormat.PNG,100,it);it.toByteArray()}else im.jpeg())
    val result=obj("ref" to ref,"w" to im.width,"h" to im.height,"points" to Arr(detection.points.toList()),"detected" to Arr(detection.points.toList()),"found" to detection.found,"hint" to detection.quality,"mode" to if(detection.found)"auto" else "original","rot" to 0,"uri" to tile(Bitmap.createScaledBitmap(im,900,(900f*im.height/im.width).toInt().coerceIn(1,2200),true)))
    im.recycle()
    return result
}
fun Paper.correct(o:Obj):Bitmap{
    val b=BitmapFactory.decodeStream(v.read(o.getString("ref")).inputStream())?:error("IMAGE")
    val pts=o.getJSONArray("points")
    val src=FloatArray(8){pts.getDouble(it).toFloat().coerceIn(0f,1f)*if(it%2==0)b.width else b.height}
    fun dist(i:Int,j:Int)=hypot(src[i]-src[j],src[i+1]-src[j+1])
    val w=max(dist(0,2),dist(4,6)).toInt()
    val h=max(dist(2,4),dist(6,0)).toInt()
    require(w in 25..4000 && h in 25..4000 && w*h<11000000){"CORNERS"}
    for(i in 0..3){
        val a=i*2;val j=(a+2)%8;val k=(a+4)%8
        require((src[j]-src[a])*(src[k+1]-src[j+1])>(src[j+1]-src[a+1])*(src[k]-src[j])){"CORNERS"}
    }
    val mat=Matrix()
    require(mat.setPolyToPoly(src,0,floatArrayOf(0f,0f,w.toFloat(),0f,w.toFloat(),h.toFloat(),0f,h.toFloat()),0,4)){"CORNERS"}
    val cm=ColorMatrix()
    when(o.optString("mode")){
        "gray"->cm.setSaturation(0f)
        "enhance"->cm.set(floatArrayOf(1.3f,0f,0f,0f,-36f,0f,1.3f,0f,0f,-36f,0f,0f,1.3f,0f,-36f,0f,0f,0f,1f,0f))
    }
    val out=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
    Canvas(out).apply{drawColor(Color.WHITE);drawBitmap(b,mat,Paint(Paint.FILTER_BITMAP_FLAG).apply{colorFilter=ColorMatrixColorFilter(cm)})}
    b.recycle()
    if(o.optString("mode")=="auto")Scanner.enhance(out)
    val rot=o.optInt("rot")
    if(rot==0)return out
    return Bitmap.createBitmap(out,0,0,w,h,Matrix().apply{postRotate(rot.toFloat())},true).also{out.recycle()}
}
fun Paper.scans(input:Arr,title:String):Obj{
    require(input.length() in 1..50){"SIZE"}
    PDDocument().use{d->
        for((i,item) in input.objects().withIndex()){
            tick(90*i/input.length())
            val b=correct(item)
            val scale=min(612f/b.width,842f/b.height)
            val p=PDPage(PDRectangle(b.width*scale,b.height*scale))
            d.addPage(p)
            PDPageContentStream(d,p).use{it.drawImage(JPEGFactory.createFromImage(d,b,.92f),0f,0f,p.mediaBox.width,p.mediaBox.height)}
            b.recycle()
        }
        return inspect(d.bytes(),title).put("scan",true).apply{
            getJSONArray("pages").objects().forEachIndexed{i,p->
                p.put("hint",input.getJSONObject(i).optString("hint"))
                val analysis=runCatching{analyze(this,i)}.getOrNull()
                if(cancelled)error("CANCEL")
                if(analysis!=null){
                    p.put("ocr",analysis.getString("ocr")).put("blank",analysis.getBoolean("blank"))
                    p.put("recognition",analysis)
                }
            }
        }
    }
}
fun Paper.analyze(doc:Obj,n:Int):Obj{
    val page=doc.getJSONArray("pages").getJSONObject(n)
    val b=renderRef(doc.getString("source"),n,1440)
    val scale=page.f("w")/b.width
    val labels=Arr()
    tick(20)
    val result=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).use{
        Tasks.await(it.process(InputImage.fromBitmap(b,0)))
    }
    for(block in result.textBlocks)for(line in block.lines){
        val r=line.boundingBox?:continue
        labels.put(obj("text" to line.text,"x" to r.left*scale,"y" to r.top*scale,"w" to r.width()*scale,"h" to r.height()*scale))
    }
    tick(65)
    val rows=IntArray(b.width*b.height)
    b.getPixels(rows,0,b.width,0,0,b.width,b.height)
    fun black(x:Int,y:Int)=Color.green(rows[y*b.width+x])<143
    val lines=Arr()
    var ink=0
    for(y in 1 until b.height-1){
        var x=0
        while(x<b.width){
            if(!black(x,y)){x++;continue}
            val start=x
            while(x<b.width && black(x,y)){x++;ink++}
            val len=(x-start)*scale
            if(len !in 8f..(page.f("w")*.85f) || black((start+x)/2,y-1))continue
            var down=y
            while(down<b.height && (black(start,down) || black((start+1).coerceAtMost(b.width-1),down)))down++
            val h=(down-y)*scale
            if(len<35 && (h !in 7f..32f || abs(len-h)>4))continue
            if(lines.length()<400)lines.put(obj("x" to start*scale,"y" to y*scale,"w" to len,"h" to h))
        }
    }
    // A faint rule in a photographed form may be split across several rows.
    // Collapse a narrow vertical band, then keep the longest supported run first.
    val rules=mutableListOf<Obj>()
    for(y in 3 until b.height-3 step 3){
        var start=-1;var end=0
        for(x in 0 until b.width){
            val dark=(y-3..y+3).any{Color.green(rows[it*b.width+x])<207}
            if(dark){
                if(start<0)start=x
                end=x
            }
            if(start>=0 && (x-end>3 || x==b.width-1)){
                val len=(end-start)*scale
                if(len in 60f..(page.f("w")*.83f) && rules.size<320){
                    rules.add(obj("x" to start*scale,"y" to y*scale,"w" to len,"h" to 1))
                }
                start=-1
            }
        }
    }
    val combined=Arr()
    val boxes=lines.objects().filter{it.f("h")>6}
    boxes.forEach{combined.put(it)}
    for(line in rules.sortedByDescending{it.f("w")}+lines.objects().filter{it.f("h")<=6}){
        val duplicate=combined.objects().any{other->
            val top=other.f("y")
            val adjacent=abs(line.f("y")-top)<4 || abs(line.f("y")-top-other.f("h"))<4
            adjacent && min(line.f("x")+line.f("w"),other.f("x")+other.f("w"))-max(line.f("x"),other.f("x"))>min(line.f("w"),other.f("w"))*.65
        }
        if(!duplicate)combined.put(line)
    }
    val blank=ink<rows.size/1200
    b.recycle()
    return obj("ocr" to result.text.take(24000),"labels" to labels,"lines" to combined,"blank" to blank)
}
