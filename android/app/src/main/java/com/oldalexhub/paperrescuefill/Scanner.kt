package com.oldalexhub.paperrescuefill

import android.graphics.Bitmap
import org.opencv.android.OpenCVLoader
import org.opencv.android.Utils
import org.opencv.core.*
import org.opencv.imgproc.Imgproc
import kotlin.math.*

data class Detection(val points:FloatArray,val quality:String,val found:Boolean,val confidence:Double)
object Scanner {
    private val ready by lazy {runCatching{OpenCVLoader.initLocal()}.getOrDefault(false)}
    private fun fallback()=Detection(floatArrayOf(0f,0f,1f,0f,1f,1f,0f,1f),"edges",false,0.0)
    fun detect(b:Bitmap):Detection {
        if(!ready)return fallback()
        val scale=min(1.0,900.0/max(b.width,b.height))
        val small=Bitmap.createScaledBitmap(b,(b.width*scale).roundToInt().coerceAtLeast(1),(b.height*scale).roundToInt().coerceAtLeast(1),true)
        val rgba=Mat()
        val gray=Mat()
        try{
            Utils.bitmapToMat(small,rgba)
            Imgproc.cvtColor(rgba,gray,Imgproc.COLOR_RGBA2GRAY)
            return detectGray(gray)
        }catch(_:Exception){return fallback()}finally{
            if(small!==b)small.recycle()
            rgba.release();gray.release()
        }
    }
    fun frame(bytes:ByteArray,w:Int,h:Int,rot:Int):Detection{
        if(!ready)return fallback()
        val gray=Mat(h,w,CvType.CV_8UC1)
        try{
            gray.put(0,0,bytes)
            if(rot!=0)Core.rotate(gray,gray,when(rot){90->Core.ROTATE_90_CLOCKWISE;180->Core.ROTATE_180;else->Core.ROTATE_90_COUNTERCLOCKWISE})
            return detectGray(gray)
        }finally{gray.release()}
    }
    private fun detectGray(gray:Mat):Detection{
        val w=gray.width().toDouble()
        val h=gray.height().toDouble()
        val blur=Mat();val mask=Mat();val hierarchy=Mat()
        val kernel=Imgproc.getStructuringElement(Imgproc.MORPH_RECT,Size(5.0,5.0))
        var best=0.0
        var points:List<Point>?=null
        val contours=ArrayList<MatOfPoint>()
        fun distance(a:Point,b:Point)=hypot(a.x-b.x,a.y-b.y)
        fun score(poly:Array<Point>){
            if(poly.size!=4)return
            val center=Point(poly.sumOf{it.x}/4,poly.sumOf{it.y}/4)
            val circular=poly.sortedBy{atan2(it.y-center.y,it.x-center.x)}
            val start=circular.indices.minBy{circular[it].x/w+circular[it].y/h}
            val a=List(4){circular[(start+it)%4]}
            val sides=List(4){distance(a[it],a[(it+1)%4])}
            if(sides.min()<min(w,h)*.20 || sides.max()/sides.min()>4.2)return
            var angle=0.0
            var area=0.0
            var evidence=0.0
            var samples=0
            for(i in 0..3){
                val u=a[i];val v=a[(i+1)%4];val z=a[(i+3)%4]
                val dx=v.x-u.x;val dy=v.y-u.y
                if(dx*(z.y-u.y)-dy*(z.x-u.x)<=0)return
                angle=max(angle,abs((dx*(z.x-u.x)+dy*(z.y-u.y))/(sides[i]*sides[(i+3)%4])))
                area+=u.x*v.y-u.y*v.x
                for(k in 1..7){
                    val x=u.x+dx*k/8;val y=u.y+dy*k/8
                    val sx=dy*5/sides[i];val sy=dx*5/sides[i]
                    if(x<6||x>=w-6||y<6||y>=h-6)continue
                    evidence+=gray.get((y+sy).toInt(),(x-sx).toInt())[0]-gray.get((y-sy).toInt(),(x+sx).toInt())[0]
                    samples++
                }
            }
            val coverage=area/(2*w*h)
            if(coverage !in .18..0.985 || angle>.68 || samples<16 || evidence/samples<8)return
            val score=.60*coverage+.19*(1-angle)+.21*min(1.0,evidence/samples/85)
            if(score>best){best=score;points=a}
        }
        try {
            Imgproc.GaussianBlur(gray,blur,Size(5.0,5.0),0.0)
            for(i in 0..2){
                when(i){
                    0->Imgproc.Canny(blur,mask,24.0,74.0)
                    1->Imgproc.threshold(blur,mask,0.0,255.0,Imgproc.THRESH_BINARY or Imgproc.THRESH_OTSU)
                    else->Imgproc.Canny(blur,mask,8.0,26.0)
                }
                Imgproc.morphologyEx(mask,mask,Imgproc.MORPH_CLOSE,kernel)
                Imgproc.findContours(mask,contours,hierarchy,Imgproc.RETR_LIST,Imgproc.CHAIN_APPROX_SIMPLE)
                for(contour in contours.filter{Imgproc.contourArea(it)>w*h*.16}.sortedByDescending{Imgproc.contourArea(it)}.take(8)){
                    val curve=MatOfPoint2f(*contour.toArray());val approx=MatOfPoint2f()
                    try{
                        for(eps in listOf(.012,.026,.045)){
                            Imgproc.approxPolyDP(curve,approx,eps*Imgproc.arcLength(curve,true),true)
                            if(approx.total()==4L){score(approx.toArray());break}
                        }
                    }finally{curve.release();approx.release()}
                }
                contours.forEach{it.release()};contours.clear()
            }
            val quad=points?:return fallback()
            val center=Point(quad.sumOf{it.x}/4,quad.sumOf{it.y}/4)
            val inner=MatOfPoint(*quad.map{Point(.92*it.x+.08*center.x,.92*it.y+.08*center.y)}.toTypedArray())
            val lap=Mat();val avg=MatOfDouble();val std=MatOfDouble()
            try {
                mask.setTo(Scalar(0.0))
                Imgproc.fillConvexPoly(mask,inner,Scalar(255.0))
                Imgproc.Laplacian(gray,lap,CvType.CV_32F)
                Core.meanStdDev(lap,avg,std,mask)
                val light=Core.mean(gray,mask).`val`[0]
                val sharp=std.toArray()[0]
                Imgproc.threshold(gray,blur,251.0,255.0,Imgproc.THRESH_BINARY)
                val glare=Core.mean(blur,mask).`val`[0]/255.0
                val hint=when{
                    light<85->"dark"
                    sharp<4.5->"blur"
                    glare in .015..0.62 && light<218->"glare"
                    else->""
                }
                val pts=FloatArray(8){if(it%2==0)(quad[it/2].x/w).toFloat()else(quad[it/2].y/h).toFloat()}
                return Detection(pts,hint,true,best)
            }finally{lap.release();avg.release();std.release();inner.release()}
        }finally{blur.release();mask.release();kernel.release();hierarchy.release();contours.forEach{it.release()}}
    }
    /** Estimate slowly varying illumination from a reduced luminance image. Preserve ink hue. */
    fun enhance(bitmap:Bitmap){
        if(!ready)return
        val w=bitmap.width;val h=bitmap.height
        val thumb=Bitmap.createScaledBitmap(bitmap,96,96,true)
        val map=Mat();val light=Mat()
        val k=Imgproc.getStructuringElement(Imgproc.MORPH_ELLIPSE,Size(9.0,9.0))
        try {
            Utils.bitmapToMat(thumb,map)
            Imgproc.cvtColor(map,light,Imgproc.COLOR_RGBA2GRAY)
            Imgproc.morphologyEx(light,light,Imgproc.MORPH_CLOSE,k)
            Imgproc.GaussianBlur(light,light,Size(11.0,11.0),0.0)
            Imgproc.resize(light,light,Size(w.toDouble(),h.toDouble()),0.0,0.0,Imgproc.INTER_LINEAR)
            val row=IntArray(w);val lum=ByteArray(w)
            for(y in 0 until h){
                bitmap.getPixels(row,0,w,0,y,w,1)
                light.get(y,0,lum)
                for(x in 0 until w){
                    val gain=264f/(lum[x].toInt() and 255).coerceIn(125,255)
                    val argb=row[x]
                    val r=(((argb shr 16 and 255)*gain)-10).toInt().coerceIn(0,255)
                    val g=(((argb shr 8 and 255)*gain)-10).toInt().coerceIn(0,255)
                    val b=(((argb and 255)*gain)-10).toInt().coerceIn(0,255)
                    row[x]=android.graphics.Color.rgb(r,g,b)
                }
                bitmap.setPixels(row,0,w,0,y,w,1)
            }
        }finally{map.release();light.release();k.release();if(thumb!==bitmap)thumb.recycle()}
    }
}
