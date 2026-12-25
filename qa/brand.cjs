const {Resvg} = require('../.local/node_modules/@resvg/resvg-js');
const fs=require('fs');
const shapes=[
['#fffdf5','M28 14H56L76 34V76Q76 86 66 86H28Q18 86 18 76V24Q18 14 28 14Z'],
['#a4dbd6','M56 14V28Q56 34 62 34H76Z'],
['#1a4257','M29 35H47V40H29ZM29 47H58V52H29ZM29 59H44V64H29Z'],
['#102d46','M42 81L46 64L74 36Q80 30 86 36L91 41Q97 47 91 53L63 81L46 85Z'],
['#34d4b6','M51 66L76 41L86 51L61 76L48 79Z'],
['#ffca70','M79 38Q82 35 85 38L90 43Q93 46 90 49L88 51L77 40Z'],
['#fffdf5','M51 66L61 76L48 79Z']];
const mark=shapes.map(([c,d])=>'<path fill="'+c+'" d="'+d+'"/>').join('');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#102d46"/>'+mark+'</svg>';
const png=(s,w,f)=>fs.writeFileSync(f,new Resvg(s,{fitTo:{mode:'width',value:w}}).render().asPng());
fs.writeFileSync('assets/logo.svg',svg);
png(svg,512,'assets/logo.png');
png(svg,512,'store_assets/icon.png');
let res='android/app/src/main/res/';
for(const [i,n] of ['m','h','xh','xxh','xxxh'].entries()) for(const suffix of ['','_round'])png(svg,[48,72,96,144,192][i],res+'mipmap-'+n+'dpi/ic_launcher'+suffix+'.png');
fs.mkdirSync(res+'mipmap-anydpi-v26',{recursive:true});
fs.writeFileSync(res+'drawable/mark.xml','<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="140" android:viewportHeight="140"><group android:translateX="17" android:translateY="20">'+shapes.map(([c,d])=>'<path android:fillColor="'+c+'" android:pathData="'+d+'"/>').join('')+'</group></vector>');
fs.writeFileSync(res+'mipmap-anydpi-v26/ic_launcher.xml','<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ink"/><foreground android:drawable="@drawable/mark"/></adaptive-icon>');
fs.writeFileSync(res+'values/ink.xml','<resources><color name="ink">#102D46</color></resources>');
png('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 500"><rect width="1024" height="500" fill="#102d46"/><circle cx="846" cy="300" r="286" fill="#164059"/><circle cx="812" cy="240" r="200" fill="#127e78"/><g transform="translate(602 44) rotate(-9 200 200) scale(4)">'+mark+'</g><g font-family="Segoe UI"><text x="78" y="212" font-size="74" font-weight="bold" fill="#fffdf5">PaperRescue</text><text x="82" y="290" font-size="48" fill="#7ce4d3">PDF Fill &amp; Sign</text><text x="84" y="369" font-size="28" fill="#fffdf5">Fill once. Reuse a blank layout.</text></g></svg>',1024,'store_assets/feature-graphic.png');