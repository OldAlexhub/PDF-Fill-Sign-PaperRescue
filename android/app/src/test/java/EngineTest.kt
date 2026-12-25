package com.oldalexhub.paperrescuefill

import org.junit.Assert.*
import org.junit.Test
class EngineTest {
 @Test fun transforms(){
    for(angle in listOf(0,90,180,270))for(u in listOf(1f,2.5f)){
        val g=Geometry(-12f,30f,320f,490f,angle,u)
        for(i in 0..20){
            val x=g.width*i/20;val y=g.height*(20-i)/20
            val (a,b)=g.pdf(x,y)
            val (l,t)=g.view(a,b)
            assertEquals(x,l,.001f);assertEquals(y,t,.001f)
        }
    }
 }
 @Test fun firstSession(){val p=Opportunities(true);repeat(20){assertFalse(p.eligible(9000000L,true))}}
 @Test fun pacing(){
    val p=Opportunities(false)
    for(i in 1..15)assertEquals(i==3||i==12,p.eligible(if(i<7)1000000 else 1800000,i!=9))
    assertFalse(Opportunities(false,2,1700000).eligible(1900000,true))
 }
}
