package com.oldalexhub.paperrescuefill

import kotlin.math.*
/** Display points measured from top left of rotated CropBox. */
class Geometry(val x:Float,val y:Float,val w:Float,val h:Float,rotation:Int,val u:Float=1f) {
    val r=((rotation%360)+360)%360
    val width=(if(r%180==0)w else h)*u
    val height=(if(r%180==0)h else w)*u
    init{require(r%90==0 && u>0 && width in 1f..14400f && height in 1f..14400f){"SIZE"}}
    fun view(a:Float,b:Float):Pair<Float,Float>{
        val l=(a-x)*u
        val t=(b-y)*u
        return when(r){0->l to height-t;90->t to l;180->width-l to t;else->width-t to height-l}
    }
    fun pdf(l:Float,t:Float):Pair<Float,Float>{
        val (a,b)=when(r){0->l to height-t;90->t to l;180->width-l to t;else->height-t to width-l}
        return x+a/u to y+b/u
    }
    fun matrix(l:Float,t:Float,boxHeight:Float):FloatArray{
        val (a,b)=pdf(l,t+boxHeight)
        val (c,d)=pdf(l+1,t+boxHeight)
        val (e,f)=pdf(l,t+boxHeight-1)
        return floatArrayOf(c-a,d-b,e-a,f-b,a,b)
    }
}
