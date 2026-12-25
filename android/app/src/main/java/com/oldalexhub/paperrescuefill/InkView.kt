package com.oldalexhub.paperrescuefill

import android.graphics.*
import android.view.*
import com.facebook.react.uimanager.*
import com.facebook.react.uimanager.annotations.ReactProp
import kotlin.math.hypot

class InkManager:SimpleViewManager<InkView>(){
    override fun getName()="PaperInk"
    override fun createViewInstance(context:ThemedReactContext)=InkView(context)
    @ReactProp(name="strokes") fun strokes(view:InkView,value:String?){view.restore(value.orEmpty())}
}
class InkView(private val react:ThemedReactContext):View(react) {
    private var data=Arr()
    private var active:Arr?=null
    private val color=Paint(Paint.ANTI_ALIAS_FLAG).apply{
        color=Color.rgb(21,57,98)
        strokeCap=Paint.Cap.ROUND
        strokeWidth=resources.displayMetrics.density*2.6f
    }
    init{setBackgroundColor(Color.WHITE);isClickable=true}
    fun restore(value:String){
        if(active!=null)return
        data=if(value.isEmpty())Arr() else Arr(value)
        invalidate()
    }
    private fun point(x:Float,y:Float){
        val s=active?:return
        val u=(x/width).coerceIn(0f,1f)
        val v=(y/height).coerceIn(0f,1f)
        val l=s.length()
        if(l>0 && hypot((s.getDouble(l-2)-u)*width,(s.getDouble(l-1)-v)*height)<2.0)return
        if(l<24000)s.put(u.toDouble()).put(v.toDouble())
    }
    override fun onTouchEvent(e:MotionEvent):Boolean{
        when(e.actionMasked){
            MotionEvent.ACTION_DOWN->{
                parent.requestDisallowInterceptTouchEvent(true)
                active=Arr()
                point(e.x,e.y)
            }
            MotionEvent.ACTION_MOVE->{
                for(i in 0 until e.historySize)point(e.getHistoricalX(i),e.getHistoricalY(i))
                point(e.x,e.y)
            }
            MotionEvent.ACTION_CANCEL,MotionEvent.ACTION_UP->{
                if(e.actionMasked==MotionEvent.ACTION_UP){
                    point(e.x,e.y)
                    active?.takeIf{it.length()>=4}?.let{data.put(it)}
                }
                active=null
                parent.requestDisallowInterceptTouchEvent(false)
                react.emitDeviceEvent("paperStroke",if(data.length()==0)"" else data.toString())
                performClick()
            }
        }
        invalidate()
        return true
    }
    override fun performClick():Boolean{super.performClick();return true}
    override fun onDraw(c:Canvas){
        super.onDraw(c)
        fun draw(s:Arr){
            for(j in 2 until s.length() step 2)c.drawLine(s.getDouble(j-2).toFloat()*width,s.getDouble(j-1).toFloat()*height,s.getDouble(j).toFloat()*width,s.getDouble(j+1).toFloat()*height,color)
        }
        for(i in 0 until data.length())draw(data.getJSONArray(i))
        active?.let{draw(it)}
    }
}
