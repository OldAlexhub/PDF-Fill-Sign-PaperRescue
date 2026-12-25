package com.oldalexhub.paperrescuefill

import android.content.*
import android.database.sqlite.*
import android.security.keystore.*
import java.io.*
import java.security.*
import java.util.UUID
import javax.crypto.*
import javax.crypto.spec.GCMParameterSpec
import org.json.*

typealias Obj=JSONObject
typealias Arr=JSONArray
fun id()=UUID.randomUUID().toString()
fun obj(vararg fields: Pair<String,Any?>)=Obj().apply{for((k,v) in fields)put(k,v)}
fun Arr.objects()=(0 until length()).map{getJSONObject(it)}
fun Obj.f(key:String)=getDouble(key).toFloat()
fun digest(bytes:ByteArray)=MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it)}
fun InputStream.bounded(max:Int=48*1024*1024):ByteArray=use {
    val out=ByteArrayOutputStream()
    val buf=ByteArray(32768)
    while(true){
        val n=read(buf)
        if(n<0)break
        require(out.size()+n<=max){"SIZE"}
        out.write(buf,0,n)
    }
    out.toByteArray()
}

class Vault(val ctx:Context):SQLiteOpenHelper(ctx,"workspace.db",null,2) {
    val dir=File(ctx.noBackupFilesDir,"vault").apply{mkdirs()}
    val out=File(ctx.cacheDir,"out").apply{mkdirs()}
    val tiles=File(ctx.cacheDir,"tiles").apply{mkdirs()}
    private val alias="paper.v1"
    private val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
    private fun key():SecretKey {
        (ks.getKey(alias,null) as? SecretKey)?.let{return it}
        check(!File(dir,"created").exists()){"KEY"}
        val gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore")
        gen.init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build())
        return gen.generateKey().also{File(dir,"created").createNewFile()}
    }
    private fun crypt(data:ByteArray,name:String,encrypt:Boolean):ByteArray{
        val c=Cipher.getInstance("AES/GCM/NoPadding")
        if(encrypt)c.init(Cipher.ENCRYPT_MODE,key())else c.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,data,0,12))
        c.updateAAD(name.toByteArray())
        return if(encrypt)c.iv+c.doFinal(data) else c.doFinal(data,12,data.size-12)
    }
    override fun onCreate(db:SQLiteDatabase){
        db.execSQL("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT NOT NULL,created INTEGER,updated INTEGER,payload BLOB NOT NULL)")
        onUpgrade(db,1,2)
    }
    override fun onUpgrade(db:SQLiteDatabase,old:Int,new:Int){
        if(old<2)db.execSQL("ALTER TABLE records ADD COLUMN revision INTEGER NOT NULL DEFAULT 1")
    }
    fun write(o:Obj){
        val k=o.getString("id")
        val bytes=crypt(o.toString().toByteArray(),k,true)
        val now=System.currentTimeMillis()
        val db=writableDatabase
        db.beginTransaction()
        try {
            db.execSQL("INSERT OR IGNORE INTO records(id,kind,created,updated,payload,revision) VALUES(?,?,?,?,?,0)",arrayOf(k,o.getString("kind"),now,now,bytes))
            db.execSQL("UPDATE records SET updated=?,payload=?,revision=revision+1 WHERE id=?",arrayOf(now,bytes,k))
            db.setTransactionSuccessful()
        }finally{db.endTransaction()}
    }
    fun all():Arr=Arr().apply{
        readableDatabase.rawQuery("SELECT id,payload FROM records ORDER BY updated DESC",null).use{cur->
            while(cur.moveToNext())put(Obj(String(crypt(cur.getBlob(1),cur.getString(0),false))))
        }
    }
    // Per-file keys keep bulk data out of Keystore Binder transactions.
    // The wrapping key remains non-exportable. The UUID authenticates both layers.
    private val magic=byteArrayOf(80,82,70,2)
    private fun seal(data:ByteArray,k:String,tmp:File){
        val secret=KeyGenerator.getInstance("AES").apply{init(256)}.generateKey()
        val wrapped=crypt(secret.encoded,k,true)
        val c=Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE,secret)
        c.updateAAD(k.toByteArray())
        tmp.outputStream().use{stream->
            stream.write(magic);stream.write(wrapped);stream.write(c.iv)
            stream.write(c.doFinal(data))
        }
    }
    fun blob(data:ByteArray):String{
        val k=id()
        val tmp=File(dir,"$k.tmp")
        try{seal(data,k,tmp);check(tmp.renameTo(File(dir,k)))}finally{tmp.delete()}
        return k
    }
    fun read(k:String):ByteArray{
        require(UUID.fromString(k).toString()==k)
        val bytes=File(dir,k).readBytes()
        if(!bytes.copyOfRange(0,4).contentEquals(magic))return crypt(bytes,k,false)
        val raw=crypt(bytes.copyOfRange(4,64),k,false)
        val c=Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE,javax.crypto.spec.SecretKeySpec(raw,"AES"),GCMParameterSpec(128,bytes,64,12))
        raw.fill(0)
        c.updateAAD(k.toByteArray())
        return c.doFinal(bytes,76,bytes.size-76)
    }
    fun purge(k:String){
        if(k=="*") {
            writableDatabase.delete("records",null,null)
            dir.listFiles()?.forEach{it.delete()}
            ks.deleteEntry(alias)
        }else{
            val before=all().objects().firstOrNull{it.getString("id")==k}?.toString().orEmpty()
            writableDatabase.delete("records","id=?",arrayOf(k))
            val after=all().toString()
            dir.listFiles()?.filter{it.name.length==36 && before.contains(it.name) && !after.contains(it.name)}?.forEach{it.delete()}
        }
        clearCache()
    }
    fun collectUnused(){
        val refs=all().toString()
        dir.listFiles()?.filter{it.name.endsWith(".tmp") || (it.name.length==36 && !refs.contains(it.name))}?.forEach{it.delete()}
    }
    fun clearCache(){listOf(out,tiles).forEach{d->d.listFiles()?.forEach{it.delete()}}}
    fun cacheSize()=listOf(out,tiles).sumOf{d->d.listFiles()?.sumOf{it.length()}?:0L}
}
