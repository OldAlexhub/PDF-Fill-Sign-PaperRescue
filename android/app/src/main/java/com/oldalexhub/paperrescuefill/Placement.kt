package com.oldalexhub.paperrescuefill

import android.app.Activity
import android.widget.FrameLayout
interface Placement {
    fun start(a: Activity, changed:()->Unit) {}
    fun height(width:Int):Int = 0
    fun attach(view: FrameLayout) {}
    fun detach(view: FrameLayout) {}
    fun options(a:Activity) {}
    fun privacy():Boolean = false
    fun finished(a:Activity,id:String) {}
    fun active(value:Boolean) {}
    fun close() {}
}
class Opportunities(private val first:Boolean, var count:Int=0, var last:Long=0) {
    var shown=0
    fun eligible(now:Long, ready:Boolean):Boolean {
        count++
        if(first || count%3!=0 || shown>=2 || now-last<600000 || !ready) return false
        last=now
        shown++
        return true
    }
}