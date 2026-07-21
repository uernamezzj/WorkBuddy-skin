(function(){
var S='wb_skin_v1',d=document,b;
function $(i){return d.getElementById(i)}
function load(){try{return JSON.parse(localStorage.getItem(S)||'{}')}catch(e){return{}}}
function save(k,v){var s=load();s[k]=v;localStorage.setItem(S,JSON.stringify(s))}
function applyBg(src){
  b=d.body||b;
  if(!b){d.addEventListener('DOMContentLoaded',function(){applyBg(src)});return}
  var bg=$('__wbs_bg');
  if(src){
    b.classList.add('wb-hasbg');
    if(!bg){bg=d.createElement('img');bg.id='__wbs_bg';b.insertBefore(bg,b.firstChild)}
    bg.src=src;
    bg.style.cssText='position:fixed !important;top:0 !important;left:0 !important;width:100vw !important;height:100vh !important;object-fit:cover !important;z-index:-1 !important;pointer-events:none !important;display:block !important;opacity:1 !important;visibility:visible !important;';
  }else{
    b.classList.remove('wb-hasbg');if(bg)bg.remove();
  }
}
function clearBg(){applyBg('');save('bg','')}

function initHotReload(){
  var ws;
  function connect(){
    try{
      ws=new WebSocket('ws://localhost:45173');
      ws.onmessage=function(e){
        try{
          var msg=JSON.parse(e.data);
          if(msg.type==='css_update'&&msg.css){
            var el=$('wb-skin-style');
            if(el){el.textContent=msg.css}
            else{el=d.createElement('style');el.id='wb-skin-style';el.textContent=msg.css;d.head.appendChild(el)}
          }
        }catch(err){}
      };
      ws.onclose=function(){setTimeout(connect,3000)};
      ws.onerror=function(){ws.close()};
    }catch(err){setTimeout(connect,3000)}
  }
  connect();
}

function injectMenuItem(){
  if($('__wbs'))return;
  var elems=d.querySelectorAll('span,div,button,p');
  for(var i=0;i<elems.length;i++){
    var el=elems[i];
    var txt=el.children.length===0?el.textContent.trim():'';
    if(txt==='设置'||txt==='外观'){
      var parentRow=el.closest('[role="menuitem"],li,button,div');
      if(parentRow&&parentRow.parentElement&&!parentRow.parentElement.querySelector('#__wbs')){
        var item=d.createElement('div');
        item.id='__wbs';
        item.className=parentRow.className||'';
        item.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 16px;cursor:pointer;font-size:13px;color:inherit;user-select:none;';
        item.innerHTML='<span>🎨</span><span>外观与壁纸设置</span>';
        item.onclick=function(e){e.preventDefault();e.stopPropagation();showPanel();};
        parentRow.parentElement.insertBefore(item,parentRow);
        break;
      }
    }
  }
}

function init(){
  b=d.body;if(!b)return setTimeout(init,50);
  var c=load();
  b.classList.add('wg');
  var op=(c.o!==undefined?c.o:75);
  var bl=(c.bl!==undefined?c.bl:16);
  var rs=(c.rs!==undefined?c.rs:10);
  b.style.setProperty('--g',op/100);
  b.style.setProperty('--b',bl+'px');
  if(c.bg)applyBg(c.bg);
  b.classList.add('wr');
  b.style.setProperty('--r10',rs+'px');
  if(c.an!==0)b.classList.add('wb-anim');

  initHotReload();
  injectMenuItem();
  new MutationObserver(injectMenuItem).observe(b,{childList:true,subtree:true});

  d.addEventListener('keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='S'||e.key==='s')){
      e.preventDefault();showPanel();
    }
  });
}

function showPanel(){
  var old=$('__wbp');if(old){old.remove();return}
  var c=load();
  var op=(c.o!==undefined?c.o:75);
  var bl=(c.bl!==undefined?c.bl:16);
  var rs=(c.rs!==undefined?c.rs:10);
  var h='<div class="__p"><div class="__po" id=__wbp_ov></div><div class="__pb"><div class="__ph"><b>🎨 外观与壁纸设置</b><span id=__wbp_x style="cursor:pointer;font-size:18px;color:#94a3b8">&times;</span></div><div style="margin-top:4px"><div style="display:flex;justify-content:space-between;color:#64748b;font-size:12px"><span>界面遮罩不透明度</span><span id=wg_op_v>'+op+'%</span></div><input type=range id=wg_op min=0 max=100 value='+op+' style=width:100%></div><div style="margin-top:6px"><div style="display:flex;justify-content:space-between;color:#64748b;font-size:12px"><span>毛玻璃模糊度</span><span id=wg_bl_v>'+bl+'px</span></div><input type=range id=wg_bl min=0 max=40 value='+bl+' style=width:100%></div><div class="__hr"></div><div><div style="font-weight:600;margin-bottom:6px">背景壁纸</div><div style="display:flex;gap:8px"><label class="__btn __btn_p">选择壁纸<input type=file id=wg_bp accept=image/* style=display:none></label><button id=wg_bc class="__btn __btn_d" style="'+(c.bg?'':'display:none')+'">移除</button></div></div><div class="__hr"></div><div><div style="display:flex;justify-content:space-between;color:#64748b;font-size:12px"><span>全局圆角</span><span id=wg_rs_v>'+rs+'px</span></div><input type=range id=wg_rs min=0 max=24 value='+rs+' style=width:100%></div><label style="display:flex;gap:6px;align-items:center;margin-top:8px;cursor:pointer"><input type=checkbox id=wg_an '+(c.an!==0?'checked':'')+'>平滑过渡</label><div style="text-align:center;margin-top:14px"><button id=wg_reset class="__btn __btn_r">恢复默认设置</button></div></div></div>';
  var pn=d.createElement('div');pn.id='__wbp';pn.innerHTML=h;
  b.appendChild(pn);
  $('__wbp_x').onclick=function(){pn.remove()};
  $('__wbp_ov').onclick=function(){pn.remove()};

  $('wg_op').oninput=function(){var v=+this.value;b.style.setProperty('--g',v/100);$('wg_op_v').textContent=v+'%';save('o',v)};
  $('wg_bl').oninput=function(){var v=+this.value;b.style.setProperty('--b',v+'px');$('wg_bl_v').textContent=v+'px';save('bl',v)};
  $('wg_rs').oninput=function(){var v=+this.value;b.classList.add('wr');b.style.setProperty('--r10',v+'px');$('wg_rs_v').textContent=v+'px';save('rs',v)};

  $('wg_bp').onchange=function(e){
    var f=e.target.files[0];if(!f)return;
    var r=new FileReader();
    r.onload=function(){applyBg(r.result);save('bg',r.result);$('wg_bc').style.display=''};
    r.readAsDataURL(f);
  };
  $('wg_bc').onclick=function(){clearBg();$('wg_bp').value='';$('wg_bc').style.display='none'};
  $('wg_an').onchange=function(){b.classList.toggle('wb-anim',this.checked);save('an',this.checked?1:0)};
  $('wg_reset').onclick=function(){localStorage.removeItem(S);location.reload()};
}
d.readyState!=='loading'?init():d.addEventListener('DOMContentLoaded',init);
})()
