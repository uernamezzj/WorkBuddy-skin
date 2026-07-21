(function(){
document.title='[SKIN] hot-load ready';
var d=document,b;
var CSS_PATH='file:///D:/Projects/AI/WorkBuddy-skin/config/custom.css';
var JS_PATH='file:///D:/Projects/AI/WorkBuddy-skin/config/custom.js';
var MARGIN=d.createElement('div');
MARGIN.id='__wbs_m';
MARGIN.cssText='position:fixed;top:8px;right:8px;z-index:999999;background:linear-gradient(135deg,#2ed573,#7bed9f);color:#333;padding:8px 14px;border-radius:8px;font:12px Consolas,monospace;box-shadow:0 4px 12px rgba(0,0,0,.2)';
MARGIN.innerHTML='[SKIN] init...';
b&&b.appendChild(MARGIN)||setInterval(function(){if(b=d.body){b.appendChild(MARGIN);clearInterval(void 0)}},50);
var log=function(m){MARGIN.innerHTML+='<br>'+m};
function read(url){
return new Promise(function(res,rej){
var x=new XMLHttpRequest();
x.open('GET',url+'?t='+Date.now());
x.timeout=2000;
x.onload=function(){res(x.responseText)};
x.onerror=function(){rej(x.statusText||'load error')};
x.ontimeout=function(){rej('timeout')};
x.send()})
}
function apply(css,js){
var s=d.createElement('style');s.id='wb_css';s.textContent=css;
d.head.appendChild(s);
try{eval(js)}catch(e){log('JS err:'+e.message)}
log('&#10003; CSS+JS applied')
}
function init(){
b=d.body;if(!b)return setTimeout(init,50);
read(CSS_PATH).then(function(css){
return read(JS_PATH).then(function(js){apply(css,js)}) 
}).catch(function(e){log('&#10007; file:// failed: '+e)})
}
d.readyState!=='loading'?init():d.addEventListener('DOMContentLoaded',init);
})()
