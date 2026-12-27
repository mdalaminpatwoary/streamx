/* StreamX receipt image: drawn in the browser from the confirmed payment details (api/verify). Used by the payment result page and the emailed receipt page. */
(function(){
  function money(n){var v=Math.round(n*100)/100;return "\u09F3"+v.toLocaleString("en-US",{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})}
  function nice(v){var m=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v||""));if(!m){var n=new Date(Date.now()+6*36e5).toISOString();m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(n)}var mo=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],h=+m[4];return (+m[3])+" "+mo[+m[2]-1]+" "+m[1]+", "+(h%12||12)+":"+m[5]+" "+(h<12?"AM":"PM")}
  function make(d,t,WA,btn){
    var txt=btn.innerHTML;btn.textContent="Preparing…";
    var items=String(d.items||"").replace(/^Renewal \|\s*/i,"").split(/\s*\|\s*Coupon/i)[0].split(/;\s*/).filter(Boolean),renew=/^Renewal \|/i.test(String(d.items||""))||!!d.renewed,topup=/Balance top-up/i.test(String(d.items||"")),due=/Payment due/i.test(String(d.items||""));
    var title=topup?"Balance top-up":due?"Payment received":renew?"Renewal receipt":"Payment receipt";
    var ref=d.reference||t,when=nice(d.date);
    var rows=[["Order reference",d.reference||t],["Date",when],["Paid with",d.method||""],["Transaction ID",d.epsTransactionId||""]].filter(function(r){return r[1]});
    var dayT=function(iso){var m=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],x=new Date(iso+"T00:00:00Z");return isNaN(x)?iso:x.getUTCDate()+" "+m[x.getUTCMonth()]+" "+x.getUTCFullYear()};
    var un=d.renewedUntil||[];un.slice().reverse().forEach(function(u){rows.unshift([un.length>1?"Valid until ("+u.service+")":"Valid until",dayT(u.end)])});
    var rw=0;(d.rewards||[]).forEach(function(r){rw+=r.a});var cu=d.customer||null;
    var W=760,pad=48,y,ctx,cv=document.createElement("canvas"),dpr=2;
    function wrap(txt,max,font){ctx.font=font;var w=String(txt).split(" "),l="",o=[];w.forEach(function(x){var t2=l?l+" "+x:x;if(ctx.measureText(t2).width>max&&l){o.push(l);l=x}else l=t2});if(l)o.push(l);return o}
    function draw(img){
      cv.width=W*dpr;cv.height=2400*dpr;ctx=cv.getContext("2d");ctx.scale(dpr,dpr);
      var F="Manrope,system-ui,-apple-system,Segoe UI,sans-serif";
      ctx.fillStyle="#f3f5fb";ctx.fillRect(0,0,W,2400);
      // header
      var g=ctx.createLinearGradient(0,0,W,170);g.addColorStop(0,"#171b3a");g.addColorStop(1,"#0b0d22");ctx.fillStyle=g;ctx.fillRect(0,0,W,170);
      ctx.fillStyle="rgba(237,49,36,.22)";ctx.beginPath();ctx.arc(W-40,0,150,0,7);ctx.fill();
      if(img)ctx.drawImage(img,pad,44,64,64);
      ctx.fillStyle="#fff";ctx.font="800 30px "+F;ctx.textBaseline="alphabetic";ctx.fillText("StreamX",pad+82,78);
      ctx.fillStyle="#9aa4c7";ctx.font="600 17px "+F;ctx.fillText("streamx.bd",pad+82,104);
      ctx.fillStyle="#ff9a8f";ctx.font="800 15px "+F;ctx.textAlign="right";ctx.fillText(title.toUpperCase(),W-pad,78);ctx.textAlign="left";
      // billed to (left) and order reference + date (right), the usual invoice layout
      y=214;var hasCu=!!(cu&&(cu.name||cu.email||cu.phone));
      if(hasCu){
        ctx.fillStyle="#6b7490";ctx.font="700 13px "+F;ctx.fillText("BILLED TO",pad,y);
        var ly=y,half=W/2-pad-10;
        [[cu.name,"800 22px "],[cu.email,"600 17px "],[cu.phone,"600 17px "]].forEach(function(l){if(!l[0])return;(function(v,f){ctx.font=f;if(ctx.measureText(v).width<=half||v.indexOf("@")<1)return wrap(v,half,f);var a=v.indexOf("@");return [v.slice(0,a),v.slice(a)]})(String(l[0]),l[1]+F).forEach(function(t2){ly+=(l[1].indexOf("800")===0?32:27);ctx.fillStyle=l[1].indexOf("800")===0?"#0e1129":"#3a4468";ctx.font=l[1]+F;ctx.textAlign="left";ctx.fillText(t2,pad,ly)})});
        ctx.textAlign="right";ctx.fillStyle="#6b7490";ctx.font="700 13px "+F;ctx.fillText("ORDER REFERENCE",W-pad,y);ctx.fillStyle="#0e1129";ctx.font="700 17px "+F;ctx.fillText(String(ref),W-pad,y+30);
        ctx.fillStyle="#6b7490";ctx.font="700 13px "+F;ctx.fillText("DATE",W-pad,y+68);ctx.fillStyle="#0e1129";ctx.font="700 17px "+F;ctx.fillText(when,W-pad,y+98);ctx.textAlign="left";
        y=Math.max(ly,y+98)+26;ctx.strokeStyle="#d5daea";ctx.lineWidth=2;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(W-pad,y);ctx.stroke();ctx.setLineDash([]);y+=34;
      }
      // status
      ctx.fillStyle="#2cb67d";ctx.beginPath();ctx.arc(pad+22,y+22,22,0,7);ctx.fill();
      ctx.strokeStyle="#fff";ctx.lineWidth=4;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(pad+12,y+22);ctx.lineTo(pad+19,y+29);ctx.lineTo(pad+33,y+14);ctx.stroke();
      ctx.fillStyle="#0e1129";ctx.font="800 30px "+F;ctx.fillText(renew?"Renewal successful":"Payment successful",pad+62,y+32);
      y+=84;ctx.fillStyle="#6b7490";ctx.font="700 14px "+F;ctx.fillText("AMOUNT PAID",pad,y);
      y+=50;ctx.fillStyle="#0e1129";ctx.font="800 54px "+F;ctx.fillText("৳"+Number(d.amount||0).toLocaleString("en-US",{maximumFractionDigits:2}),pad,y);
      y+=34;ctx.strokeStyle="#d5daea";ctx.lineWidth=2;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(W-pad,y);ctx.stroke();ctx.setLineDash([]);
      // items
      y+=40;ctx.fillStyle="#6b7490";ctx.font="700 14px "+F;ctx.fillText(topup||due?"DETAILS":"ITEMS",pad,y);
      if(renew){ctx.font="800 12px "+F;var pl="RENEWED",pw=ctx.measureText(pl).width+(("letterSpacing" in ctx)?7:0)+24;ctx.fillStyle="#e3f6ee";ctx.beginPath();ctx.roundRect?ctx.roundRect(W-pad-pw,y-17,pw,26,13):ctx.rect(W-pad-pw,y-17,pw,26);ctx.fill();ctx.fillStyle="#17855a";if("letterSpacing" in ctx)ctx.letterSpacing="1px";ctx.textAlign="left";ctx.fillText(pl,W-pad-pw+12,y+1);if("letterSpacing" in ctx)ctx.letterSpacing="0px"}
      items.forEach(function(it){wrap(it,W-pad*2,"700 20px "+F).forEach(function(l){y+=32;ctx.fillStyle="#0e1129";ctx.font="700 20px "+F;ctx.fillText(l,pad,y)})});
      un.forEach(function(u){y+=20;var cy=y,ch=54;ctx.fillStyle="#e9f7f0";ctx.strokeStyle="#bfe6d3";ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect?ctx.roundRect(pad,cy,W-pad*2,ch,14):ctx.rect(pad,cy,W-pad*2,ch);ctx.fill();ctx.stroke();ctx.fillStyle="#17855a";ctx.font="700 17px "+F;ctx.textAlign="left";ctx.fillText(un.length>1?"Valid until \u00B7 "+u.service:"Valid until",pad+22,cy+33);ctx.font="800 20px "+F;ctx.textAlign="right";ctx.fillText(dayT(u.end),W-pad-22,cy+34);ctx.textAlign="left";y+=ch});
      y+=22;ctx.strokeStyle="#d5daea";ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(W-pad,y);ctx.stroke();ctx.setLineDash([]);
      rows.filter(function(r){return !(hasCu&&(r[0]==="Order reference"||r[0]==="Date"))&&r[0].indexOf("Valid until")!==0}).forEach(function(r){y+=44;ctx.fillStyle="#6b7490";ctx.font="600 18px "+F;ctx.textAlign="left";ctx.fillText(r[0],pad,y);ctx.fillStyle="#0e1129";ctx.font="700 18px "+F;ctx.textAlign="right";ctx.fillText(String(r[1]),W-pad,y)});
      ctx.textAlign="left";
      if(rw>0){y+=36;
        var bx=pad,bw=W-pad*2,bh=92,rs=d.rewards||[],why=rs.length===1?String(rs[0].n||""):(rs.length>1?"On-time cashback and streak rewards":"");
        var bg=ctx.createLinearGradient(bx,y,bx+bw,y+bh);bg.addColorStop(0,"#fff3d1");bg.addColorStop(1,"#fffaf0");ctx.fillStyle=bg;ctx.strokeStyle="#f1d68a";ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,y,bw,bh,18):ctx.rect(bx,y,bw,bh);ctx.fill();ctx.stroke();
        // gold coin
        var cx=bx+22+30,cyy=y+bh/2,cg=ctx.createLinearGradient(cx-30,cyy-30,cx+30,cyy+30);cg.addColorStop(0,"#f7d56b");cg.addColorStop(1,"#d99a1e");
        ctx.fillStyle=cg;ctx.beginPath();ctx.arc(cx,cyy,30,0,7);ctx.fill();ctx.strokeStyle="rgba(255,255,255,.6)";ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cyy,23,0,7);ctx.stroke();
        ctx.fillStyle="#7a4d00";ctx.font="800 32px "+F;ctx.textAlign="center";ctx.fillText("\u09F3",cx,cyy+11);
        var lx=bx+22+60+18,maxw=bw-(lx-bx)-22-150;ctx.textAlign="left";
        ctx.fillStyle="#8a5a00";ctx.font="800 19px "+F;ctx.fillText("Cashback earned",lx,why?y+bh/2-4:y+bh/2+7);
        if(why){ctx.fillStyle="#a57a2a";ctx.font="600 14px "+F;var wt=why;while(ctx.measureText(wt).width>maxw&&wt.length>8)wt=wt.slice(0,-2);if(wt!==why)wt=wt.replace(/\s+$/,"")+"\u2026";ctx.fillText(wt,lx,y+bh/2+22)}
        ctx.textAlign="right";ctx.fillStyle="#8a5a00";ctx.font="800 28px "+F;ctx.fillText(money(rw),bx+bw-22,y+bh/2+2);
        ctx.fillStyle="#a57a2a";ctx.font="700 13px "+F;var wl="Added to your wallet",ww=ctx.measureText(wl).width,wx=bx+bw-22,wy=y+bh/2+26;ctx.fillText(wl,wx,wy);ctx.strokeStyle="#a57a2a";ctx.lineWidth=2;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(wx-ww-22,wy-5);ctx.lineTo(wx-ww-17,wy);ctx.lineTo(wx-ww-8,wy-10);ctx.stroke();
        ctx.textAlign="left";y+=bh}
      y+=34;
      if(window.qrcode){try{
        var q=qrcode(0,"M");q.addData("https://streamx.bd/account/");q.make();
        var n=q.getModuleCount(),cs=Math.floor(112/n),qs=cs*n,tile=qs+28,bx2=pad,bw2=W-pad*2,bh2=Math.max(tile+52,198);
        var rr=function(x,yy,w,h,r){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,yy,w,h,r):ctx.rect(x,yy,w,h)};
        ctx.fillStyle="#fff";ctx.strokeStyle="#dde2f0";ctx.lineWidth=1.5;rr(bx2,y,bw2,bh2,22);ctx.fill();ctx.stroke();
        var tx=bx2+30,ty=y+(bh2-134)/2+13;ctx.textAlign="left";
        ctx.fillStyle="#6b7490";ctx.font="700 13px "+F;var ls=("letterSpacing" in ctx);if(ls)ctx.letterSpacing="2px";ctx.fillText("YOUR ACCOUNT",tx,ty);if(ls)ctx.letterSpacing="0px";
        ctx.fillStyle="#0e1129";ctx.font="800 25px "+F;ctx.fillText("Manage your subscription",tx,ty+36);
        ctx.fillStyle="#6b7490";ctx.font="600 15px "+F;ctx.fillText("Renewals, wallet and cashback",tx,ty+64);
        var u="streamx.bd/account";ctx.font="700 15px "+F;var uw=ctx.measureText(u).width+32;
        ctx.fillStyle="#f3f5fb";rr(tx,ty+84,uw,36,18);ctx.fill();ctx.fillStyle="#0e1129";ctx.fillText(u,tx+16,ty+108);
        var tx2=bx2+bw2-26-tile,ty2=y+(bh2-tile)/2;
        ctx.fillStyle="#fff";ctx.strokeStyle="#dde2f0";ctx.lineWidth=1.5;rr(tx2,ty2,tile,tile,16);ctx.fill();ctx.stroke();
        var qx=tx2+14,qy=ty2+14;ctx.fillStyle="#0e1129";
        for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(q.isDark(r,c))ctx.fillRect(qx+c*cs,qy+r*cs,cs,cs);
        y+=bh2;
      }catch(e){}}
      y+=34;ctx.fillStyle="#6b7490";ctx.font="600 16px "+F;ctx.textAlign="center";ctx.fillText("Thank you for choosing StreamX",W/2,y);y+=26;ctx.fillText("Questions? WhatsApp us at +"+WA,W/2,y);y+=44;ctx.textAlign="left";
      var out=document.createElement("canvas");out.width=W*dpr;out.height=Math.ceil(y*dpr);out.getContext("2d").drawImage(cv,0,0);
      out.toBlob(function(b){
        var url=URL.createObjectURL(b),a=document.createElement("a");a.href=url;a.download="StreamX-receipt-"+(d.reference||t)+".png";document.body.appendChild(a);a.click();a.remove();
        setTimeout(function(){URL.revokeObjectURL(url)},4000);btn.innerHTML=txt;
      },"image/png");
    }
    var go=function(img){try{draw(img)}catch(e){btn.innerHTML=txt}};
    var load=function(){var im=new Image();im.onload=function(){go(im)};im.onerror=function(){go(null)};im.src="/assets/img/brand/logo.png"};
    try{Promise.race([Promise.all([document.fonts.load("800 30px Manrope"),document.fonts.load("700 20px Manrope"),document.fonts.load("600 18px Manrope")]),new Promise(function(r){setTimeout(r,1200)})]).then(load,load)}catch(e){load()}
  }

  window.sxReceipt={make:make};
})();
