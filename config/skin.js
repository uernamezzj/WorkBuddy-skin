(function(){var R=Math.round,M=Math.max,N=Math.min;
  var S='wb_skin_v1',d=document,b,zm=0,lastW=0;
  function $(i){return d.getElementById(i)}
  function load(){try{return JSON.parse(localStorage[S]||'{}')}catch(e){return{}}}
  function save(k,v){var s=load();s[k]=v;localStorage[S]=JSON.stringify(s))}

  function applyZoom(l){
    zm=M(-4,N(8,l));
    d.documentElement.style.setProperty('--wb-chat-zoom',(1+zm*0.08).toFixed(2));
    save('z',zm);
  }

  function triggerZoom(dir){
    if(dir==='reset')applyZoom(0);
    else if(dir==='in'&&zm<8)applyZoom(zm+1);
    else if(dir==='out'&&zm>-4)applyZoom(zm-1);
  }

  function applyBg(src){
    b=d.body||b;if(!b){d.addEventListener('DOMContentLoaded',function(){applyBg(src)});return}
    var bg=$('__wbs_bg');
    if(src){
      b.classList.add('wb-hasbg');
      if(!bg){bg=d.createElement('img');bg.id='__wbs_bg';b.insertBefore(bg,b.firstChild)}
      if(bg.src!==src)bg.src=src;
    }else{
      b.classList.remove('wb-hasbg');
      if(bg)bg.remove();
    }
  }

  function showCropper(file,cb){
    var r=new FileReader();
    r.onload=function(e){
      var img=new Image();
      img.onload=function(){
        var iw=img.naturalWidth,ih=img.naturalHeight,sw=window.screen.width||1920,sh=window.screen.height||1080;
        var asp=sw/sh,tw=N(sw,2560),th=R(tw/asp);
        var m=d.createElement('div');
        m.className='__p';
        m.innerHTML='<div class="__po"></div><div class="__pb">' +
          '<div class="__ph"><b>裁剪壁纸</b><span id="__cx" class="__cls">&times;</span></div>' +
          '<div class="__carea" id="__ca"><img id="__ci" src="'+e.target.result+'"><div id="__wbc_b"><div class="__cgrid"></div></div></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">' +
            '<button id="__cc" class="__btn __btn_d">取消</button><button id="__co" class="__btn __btn_p">应用</button>' +
          '</div></div>';
        d.body.appendChild(m);
        var area=$('__ca'),cImg=$('__ci'),box=$('__wbc_b');
        var sc=N(520/iw,320/ih,1),pw=R(iw*sc),ph=R(ih*sc);
        cImg.style.width=area.style.width=pw+'px';
        cImg.style.height=area.style.height=ph+'px';
        var bw=pw/ph>asp?R(ph*asp):pw,bh=pw/ph>asp?ph:R(pw/asp);
        var bx=R((pw-bw)/2),by=R((ph-bh)/2);
        function upd(){box.style.cssText='left:'+bx+'px;top:'+by+'px;width:'+bw+'px;height:'+bh+'px'}
        upd();
        var drag=0,sx,sy,ox,oy;
        box.onmousedown=function(ev){ev.preventDefault();drag=1;sx=ev.clientX;sy=ev.clientY;ox=bx;oy=by};
        d.onmousemove=function(ev){
          if(!drag)return;
          bx=M(0,N(pw-bw,ox+ev.clientX-sx));
          by=M(0,N(ph-bh,oy+ev.clientY-sy));
          upd();
        };
        d.onmouseup=function(){drag=0};
        area.onwheel=function(ev){
          ev.preventDefault();
          var nbw=R(bw*(ev.deltaY<0?1.08:0.92)),nbh=R(nbw/asp);
          if(nbw<=pw&&nbh<=ph&&nbw>=60){
            var rc=area.getBoundingClientRect(),cx=ev.clientX-rc.left,cy=ev.clientY-rc.top;
            bx=M(0,N(pw-nbw,R(cx-(cx-bx)/bw*nbw)));
            by=M(0,N(ph-nbh,R(cy-(cy-by)/bh*nbh)));
            bw=nbw;bh=nbh;
            upd();
          }
        };
        function close(){d.onmousemove=d.onmouseup=null;m.remove()}
        $('__cx').onclick=$('__cc').onclick=close;
        $('__co').onclick=function(){
          var f=iw/pw,cv=d.createElement('canvas');cv.width=tw;cv.height=th;
          var ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';
          ctx.drawImage(img,R(bx*f),R(by*f),R(bw*f),R(bh*f),0,0,tw,th);
          var res=cv.toDataURL('image/jpeg',0.82);close();cb(res);
        };
      };
      img.src=e.target.result;
    };
    r.readAsDataURL(file);
  }

  var AVATAR='data:image/webp;base64,UklGRuoAAABXRUJQVlA4IN4AAAAwBgCdASocABwAPo00l0elIqIhN/VYAKARiWQAs69QnysGWTRSDkY8ebIWcUJH0Yl08D4Xm05QkJwAAP78q7IOiK1QltwKHIpJzkH5E+AF7G37syFMkekYYO9+/RBJtv6mD8YQx8mC3CQlA/48pqVWSrlSNPYxe6i4S6EGnhF/LGyH2I6IZ5Zc38d3KaQgFavqow8icsxXgFi0r9PTJ1jUbASCIPWRNyJTxCjgD+RWKMkOS/nPJKfv2x/7Yyb5/FiicMyFSXAJDjS7E5TkmbqRYWL8+//rIq1XtPsgAAA=';

  function applyAvatar(){
    var old=d.querySelectorAll('.wb-av');
    for(var k=0;k<old.length;k++)old[k].remove();
    var imgs=d.querySelectorAll('.umt-av,.user-menu-trigger img,.account-panel__avatar img,img[alt="user avatar"],.user-menu-header img');
    for(var i=0;i<imgs.length;i++){
      var im=imgs[i];
      if(im.closest('#__wbp'))continue;
      if(im.src!==AVATAR){im.src=AVATAR;im.style.borderRadius='50%';im.style.objectFit='cover'}
    }
    var ap=d.querySelector('.account-panel__avatar');
    if(ap&&!ap.querySelector('img')){
      ap.innerHTML='<img src="'+AVATAR+'" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">';
    }
  }

  function injectMenuItem(){
    applyAvatar();
    if($('__wbs'))return;
    var c=d.querySelector('.user-menu-items')||d.querySelector('.user-menu-popover');
    if(!c)return;
    var item=d.createElement('div');
    item.id='__wbs';
    item.className='user-menu-item';
    item.innerHTML='<span>🎨</span><span class="__flex1">外观设置</span><span style="color:#94a3b8;font-size:11px">Ctrl+Shift+S</span>';
    item.onclick=function(e){e.preventDefault();e.stopPropagation();showPanel()};
    var ref=c.querySelector('.user-menu-item--logout')||c.querySelector('.user-menu-separator')||c.lastElementChild;
    if(ref)c.insertBefore(item,ref);
    else c.appendChild(item);
  }

  function showPanel(){
    var old=$('__wbp');if(old){old.remove();return}
    var c=load(),op=c.o??35,anim=c.an??1;
    function row(id,label,val,unit,max){
      return '<div class="__row"><div class="__row-header"><span>'+label+'</span><span id="'+id+'_v">'+val+unit+'</span></div><input type="range" id="'+id+'" min="0" max="'+max+'" value="'+val+'"></div>';
    }
    var pn=d.createElement('div');
    pn.id='__wbp';pn.className='__p';
    pn.innerHTML='<div class="__po" id="__wbp_ov"></div>' +
      '<div class="__pb">' +
        '<div class="__ph"><b>外观设置</b><span id="__wbp_x" class="__cls">&times;</span></div>' +
        row('wg_op','遮罩不透明度',op,'%',100) +
        '<div class="__hr"></div>' +
        '<div><div class="__lbl">背景壁纸</div><div class="__flex"><label class="__btn __btn_p">选择并裁剪<input type="file" id="wg_bp" accept="image/*" style="display:none"></label><button id="wg_bc" class="__btn __btn_d" style="'+(c.bg?'':'display:none')+'">移除壁纸</button></div></div>' +
        '<label class="__chk"><input type="checkbox" id="wg_an" '+(anim?'checked':'')+'> 平滑动画</label>' +
        '<div class="__tc"><button id="wg_reset" class="__btn __btn_r">恢复默认</button></div>' +
      '</div>';
    b.appendChild(pn);
    $('__wbp_x').onclick=$('__wbp_ov').onclick=function(){pn.remove()};
    $('wg_op').oninput=function(){var v=+this.value;b.style.setProperty('--g',v/100);$('wg_op_v').textContent=v+'%';save('o',v)};
    $('wg_bp').onchange=function(e){
      var f=e.target.files[0];if(!f)return;
      showCropper(f,function(dataUrl){applyBg(dataUrl);save('bg',dataUrl);$('wg_bc').style.display=''});
    };
    $('wg_bc').onclick=function(){applyBg('');save('bg','none');$('wg_bp').value='';$('wg_bc').style.display='none'};
    $('wg_an').onchange=function(){b.classList.toggle('wb-anim',this.checked);save('an',this.checked?1:0)};
    $('wg_reset').onclick=function(){delete localStorage[S];location.reload()};
  }

  }catch(e){}return''}
function init(){
    b=d.body;if(!b)return setTimeout(init,50);
    var c=load(),op=c.o??35,anim=c.an??1;
    zm=c.z??0;
    try{if(window.__workbuddyZoomDispatch)window.__workbuddyZoomDispatch('reset')}catch(e){}
    d.documentElement.style.setProperty('--wb-chat-zoom',(1+zm*0.08).toFixed(2));
    b.style.setProperty('--g',op/100);
    b.classList.add('wr');
    if(anim)b.classList.add('wb-anim');
    var bg=c.bg==='none'?'':(c.bg||'../../wallpaper.webp');if(bg)applyBg(bg);

    injectMenuItem();
    applyAvatar();
    d.addEventListener('click',function(){setTimeout(function(){var R=Math.round,M=Math.max,N=Math.min;injectMenuItem();applyAvatar()},50)});
    new MutationObserver(function(){var R=Math.round,M=Math.max,N=Math.min;injectMenuItem();applyAvatar()}).observe(b,{childList:true,subtree:true});
    setInterval(applyAvatar,500);

    window.addEventListener('wheel',function(e){
      if(!e.ctrlKey)return;
      e.preventDefault();e.stopPropagation();
      var now=Date.now();if(now-lastW<70)return;lastW=now;
      triggerZoom(e.deltaY<0?'in':'out');
    },{passive:false,capture:true});

    d.addEventListener('keydown',function(e){
      if(!e.ctrlKey&&!e.metaKey)return;
      if(e.key==='0'||e.code==='Numpad0'||e.code==='Digit0'){
        e.preventDefault();e.stopPropagation();triggerZoom('reset');
      }else if(e.key==='='||e.key==='+'||e.code==='Equal'||e.code==='NumpadAdd'){
        e.preventDefault();e.stopPropagation();triggerZoom('in');
      }else if(e.key==='-'||e.key==='_'||e.code==='Minus'||e.code==='NumpadSubtract'){
        e.preventDefault();e.stopPropagation();triggerZoom('out');
      }else if(e.shiftKey&&(e.key==='S'||e.key==='s')){
        e.preventDefault();showPanel();
      }
    },true);
  }

  if(d.readyState!=='loading')init();
  else d.addEventListener('DOMContentLoaded',init);
})();
