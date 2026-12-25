package com.oldalexhub.paperrescuefill

import android.app.Activity
import android.content.Context
import android.net.*
import android.widget.FrameLayout
import android.view.Gravity
import android.os.SystemClock
import com.google.android.gms.ads.*
import com.google.android.gms.ads.interstitial.*
import com.google.android.ump.*

class PlacementImpl: Placement {
    private lateinit var info: ConsentInformation
    private var changed:()->Unit={}
    private var started=false
    private var initializing=false
    private var initialized=false
    private var refreshed=false
    private var foreground=true
    private var disposed=false
    private var failedWidth=0
    private var banner:AdView?=null
    private var full:InterstitialAd?=null
    private var loaded=0L
    private var loading=false
    private var generation=0
    private var context:Context?=null
    private lateinit var policy:Opportunities
    private fun ready() = !disposed && foreground && initialized && refreshed && info.canRequestAds()
    private fun online():Boolean {
        val cm=context?.getSystemService(ConnectivityManager::class.java)?:return false
        return cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)==true
    }
    override fun start(a:Activity,changed:()->Unit){
        this.changed=changed
        if(started)return
        started=true
        context=a.applicationContext
        val prefs=a.getSharedPreferences("frequency",0)
        policy=Opportunities(!prefs.getBoolean("opened",false),prefs.getInt("count",0),prefs.getLong("last",0))
        prefs.edit().putBoolean("opened",true).apply()
        info=UserMessagingPlatform.getConsentInformation(a)
        val params=ConsentRequestParameters.Builder()
        if(TESTING)params.setConsentDebugSettings(ConsentDebugSettings.Builder(a).setDebugGeography(ConsentDebugSettings.DebugGeography.DEBUG_GEOGRAPHY_EEA).build())
        info.requestConsentInfoUpdate(a,params.build(),{
            if(!disposed && !a.isFinishing) UserMessagingPlatform.loadAndShowConsentFormIfRequired(a){e->update(e==null)}
        },{update(false)})
    }
    private fun update(ok:Boolean){
        refreshed=ok
        if(ok && !disposed && info.canRequestAds() && !initializing){
            initializing=true
            val ctx=context?:return
            Thread { MobileAds.initialize(ctx) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    initialized=true
                    changed()
                    preload()
                }
            }}.start()
        }
        changed()
        preload()
    }
    override fun privacy()=started && info.privacyOptionsRequirementStatus==ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
    override fun options(a:Activity){
        generation++
        refreshed=false
        banner?.destroy()
        banner=null
        full=null
        changed()
        UserMessagingPlatform.showPrivacyOptionsForm(a){update(it==null)}
    }
    private fun size(w:Int)=AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(requireNotNull(context),w)
    override fun height(width:Int):Int {
        if(!ready() || width<240 || width==failedWidth || !online())return 0
        preload()
        return size(width).height
    }
    override fun attach(view:FrameLayout){
        view.post {
            if(!view.isAttachedToWindow || !ready())return@post
            val w=(view.width/view.resources.displayMetrics.density).toInt()
            if(w<240)return@post
            banner?.destroy()
            val ad=AdView(view.context)
            banner=ad
            ad.setAdSize(size(w))
            ad.adUnitId=ANCHOR
            ad.adListener=object:AdListener(){
                override fun onAdFailedToLoad(e:LoadAdError){
                    if(banner!==ad)return
                    failedWidth=w
                    ad.destroy()
                    banner=null
                    changed()
                    view.postDelayed({if(!disposed){ failedWidth=0;changed() }},60000)
                }
            }
            view.addView(ad,FrameLayout.LayoutParams(-2,-2,Gravity.CENTER))
            if(ready())ad.loadAd(AdRequest.Builder().build())
        }
    }
    override fun detach(view:FrameLayout){
        if(banner?.parent===view){banner?.destroy();banner=null}
        view.removeAllViews()
    }
    private fun preload(){
        if(!ready() || !online() || loading || policy.shown>=2)return
        if(full!=null && SystemClock.elapsedRealtime()-loaded<3300000)return
        val tag=generation
        loading=true
        InterstitialAd.load(context?:return,FULL,AdRequest.Builder().build(),object:InterstitialAdLoadCallback(){
            override fun onAdLoaded(ad:InterstitialAd){
                loading=false
                if(ready() && tag==generation){full=ad;loaded=SystemClock.elapsedRealtime()}
            }
            override fun onAdFailedToLoad(error:LoadAdError){loading=false}
        })
    }
    override fun finished(a:Activity,id:String){
        if(!started || id.isBlank())return
        val prefs=a.getSharedPreferences("frequency",0)
        if(prefs.contains(id))return
        val ad=full
        val valid=ad!=null && ready() && online() && a.hasWindowFocus() && !a.isFinishing && SystemClock.elapsedRealtime()-loaded<3300000
        val show=policy.eligible(System.currentTimeMillis(),valid)
        prefs.edit().putBoolean(id,true).putInt("count",policy.count).putLong("last",policy.last).apply()
        if(show && ad!=null){
            full=null
            ad.fullScreenContentCallback=object:FullScreenContentCallback(){
                override fun onAdDismissedFullScreenContent(){preload()}
                override fun onAdFailedToShowFullScreenContent(e:AdError){preload()}
            }
            ad.show(a)
        }
    }
    override fun active(value:Boolean){
        foreground=value
        if(value){banner?.resume();changed();preload()}else banner?.pause()
    }
    override fun close(){disposed=true;banner?.destroy();banner=null;full=null;changed={}}
}