(function () {
  var S = 'wb_skin_v1', d = document, b, zm = 0, lastW = 0;
  function $(id) { return d.getElementById(id); }
  function load() { try { return JSON.parse(localStorage.getItem(S) || '{}'); } catch (e) { return {}; } }
  function save(k, v) { var s = load(); s[k] = v; localStorage.setItem(S, JSON.stringify(s)); }

  function applyZoom(lvl) {
    zm = Math.max(-4, Math.min(8, lvl));
    // 右侧主视窗超广角放缩 [0.68x ~ 1.64x]
    var chatF = (1 + zm * 0.08).toFixed(2);
    d.documentElement.style.setProperty('--wb-chat-zoom', chatF);
    save('z', zm);
    var dir = lvl === 0 ? 'reset' : (lvl > 0 ? 'in' : 'out');
    try {
      if (window.__workbuddyZoomDispatch) window.__workbuddyZoomDispatch(dir);
      d.dispatchEvent(new KeyboardEvent('keydown', { key: dir === 'reset' ? '0' : (dir === 'in' ? '=' : '-'), ctrlKey: true, bubbles: true }));
    } catch (e) {}
  }

  function triggerZoom(dir) {
    if (dir === 'reset') { applyZoom(0); return; }
    if (dir === 'in') { if (zm >= 8) return; applyZoom(zm + 1); }
    else if (dir === 'out') { if (zm <= -4) return; applyZoom(zm - 1); }
  }

  function applyBg(src) {
    b = d.body || b;
    if (!b) { d.addEventListener('DOMContentLoaded', function () { applyBg(src); }); return; }
    var bg = $('__wbs_bg');
    if (src) {
      b.classList.add('wb-hasbg');
      if (!bg) {
        bg = d.createElement('img');
        bg.id = '__wbs_bg';
        b.insertBefore(bg, b.firstChild);
      }
      if (bg.src !== src) bg.src = src;
    } else {
      b.classList.remove('wb-hasbg');
      if (bg) bg.remove();
    }
  }

  function showCropper(file, cb) {
    var r = new FileReader();
    r.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var iw = img.naturalWidth, ih = img.naturalHeight, sw = window.screen.width || 1920, sh = window.screen.height || 1080;
        var asp = sw / sh, tw = Math.min(sw, 2560), th = Math.round(tw / asp);
        var m = d.createElement('div');
        m.className = '__p';
        m.innerHTML = '<div class="__po"></div><div class="__pb">' +
          '<div class="__ph"><b>裁剪壁纸</b><span id="__cx" style="cursor:pointer;font-size:20px">&times;</span></div>' +
          '<div class="__carea" id="__ca"><img id="__ci" src="' + e.target.result + '"><div id="__wbc_b"><div class="__cgrid"></div></div></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">' +
            '<button id="__cc" class="__btn __btn_d">取消</button><button id="__co" class="__btn __btn_p">应用</button>' +
          '</div></div>';
        d.body.appendChild(m);
        var area = $('__ca'), cImg = $('__ci'), box = $('__wbc_b');
        var sc = Math.min(520 / iw, 320 / ih, 1), pw = Math.round(iw * sc), ph = Math.round(ih * sc);
        cImg.style.width = area.style.width = pw + 'px';
        cImg.style.height = area.style.height = ph + 'px';
        var bw = pw / ph > asp ? Math.round(ph * asp) : pw, bh = pw / ph > asp ? ph : Math.round(pw / asp);
        var bx = Math.round((pw - bw) / 2), by = Math.round((ph - bh) / 2);
        function upd() { box.style.cssText = 'left:' + bx + 'px;top:' + by + 'px;width:' + bw + 'px;height:' + bh + 'px'; }
        upd();
        var drag = 0, sx, sy, ox, oy;
        box.onmousedown = function (ev) { ev.preventDefault(); drag = 1; sx = ev.clientX; sy = ev.clientY; ox = bx; oy = by; };
        d.onmousemove = function (ev) {
          if (!drag) return;
          bx = Math.max(0, Math.min(pw - bw, ox + ev.clientX - sx));
          by = Math.max(0, Math.min(ph - bh, oy + ev.clientY - sy));
          upd();
        };
        d.onmouseup = function () { drag = 0; };
        area.onwheel = function (ev) {
          ev.preventDefault();
          var nbw = Math.round(bw * (ev.deltaY < 0 ? 1.08 : 0.92)), nbh = Math.round(nbw / asp);
          if (nbw <= pw && nbh <= ph && nbw >= 60) {
            var rc = area.getBoundingClientRect(), cx = ev.clientX - rc.left, cy = ev.clientY - rc.top;
            bx = Math.max(0, Math.min(pw - nbw, Math.round(cx - (cx - bx) / bw * nbw)));
            by = Math.max(0, Math.min(ph - nbh, Math.round(cy - (cy - by) / bh * nbh)));
            bw = nbw; bh = nbh;
            upd();
          }
        };
        function close() { d.onmousemove = d.onmouseup = null; m.remove(); }
        $('__cx').onclick = $('__cc').onclick = close;
        $('__co').onclick = function () {
          var f = iw / pw, cv = d.createElement('canvas');
          cv.width = tw; cv.height = th;
          var ctx = cv.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, Math.round(bx * f), Math.round(by * f), Math.round(bw * f), Math.round(bh * f), 0, 0, tw, th);
          var res = cv.toDataURL('image/jpeg', 0.82);
          close();
          cb(res);
        };
      };
      img.src = e.target.result;
    };
    r.readAsDataURL(file);
  }

  var AVATAR = 'data:image/webp;base64,UklGRuoAAABXRUJQVlA4IN4AAAAwBgCdASocABwAPo00l0elIqIhN/VYAKARiWQAs69QnysGWTRSDkY8ebIWcUJH0Yl08D4Xm05QkJwAAP78q7IOiK1QltwKHIpJzkH5E+AF7G37syFMkekYYO9+/RBJtv6mD8YQx8mC3CQlA/48pqVWSrlSNPYxe6i4S6EGnhF/LGyH2I6IZ5Zc38d3KaQgFavqow8icsxXgFi0r9PTJ1jUbASCIPWRNyJTxCjgD+RWKMkOS/nPJKfv2x/7Yyb5/FiicMyFSXAJDjS7E5TkmbqRYWL8+//rIq1XtPsgAAA=';

  function applyAvatar() {
    var old = d.querySelectorAll('.wb-custom-avatar');
    for (var k = 0; k < old.length; k++) old[k].remove();
    var imgs = d.querySelectorAll('.user-menu-trigger-avatar-img,.user-menu-trigger img,.account-panel__avatar img,img[alt="user avatar"],.user-menu-header img');
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      if (im.closest('#__wbp')) continue;
      if (im.src !== AVATAR) {
        im.src = AVATAR;
        im.style.borderRadius = '50%';
        im.style.objectFit = 'cover';
      }
    }
    var apAv = d.querySelector('.account-panel__avatar');
    if (apAv && !apAv.querySelector('img')) {
      apAv.innerHTML = '<img src="' + AVATAR + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">';
    }
  }

  function injectMenuItem() {
    applyAvatar();
    if ($('__wbs')) return;
    var c = d.querySelector('.user-menu-items') || d.querySelector('.user-menu-popover');
    if (!c) return;
    var item = d.createElement('div');
    item.id = '__wbs';
    item.className = 'user-menu-item';
    item.innerHTML = '<span>🎨</span><span style="flex:1">外观设置</span><span style="color:#94a3b8;font-size:11px">Ctrl+Shift+S</span>';
    item.onclick = function (e) { e.preventDefault(); e.stopPropagation(); showPanel(); };
    var ref = c.querySelector('.user-menu-item--logout') || c.querySelector('.user-menu-separator') || c.lastElementChild;
    if (ref) c.insertBefore(item, ref);
    else c.appendChild(item);
  }

  function showPanel() {
    var old = $('__wbp');
    if (old) { old.remove(); return; }
    var c = load(), op = c.o ?? 35, anim = c.an ?? 1;
    function row(id, label, val, unit, max) {
      return '<div class="__row"><div class="__row-header"><span>' + label + '</span><span id="' + id + '_v">' + val + unit + '</span></div><input type="range" id="' + id + '" min="0" max="' + max + '" value="' + val + '"></div>';
    }
    var pn = d.createElement('div');
    pn.id = '__wbp';
    pn.className = '__p';
    pn.innerHTML = '<div class="__po" id="__wbp_ov"></div>' +
      '<div class="__pb">' +
        '<div class="__ph"><b>外观设置</b><span id="__wbp_x" style="cursor:pointer;font-size:20px">&times;</span></div>' +
        row('wg_op', '界面遮罩不透明度', op, '%', 100) +
        '<div class="__hr"></div>' +
        '<div><div style="font-weight:600;margin:6px 0">背景壁纸</div><div style="display:flex;gap:8px"><label class="__btn __btn_p">选择并裁剪<input type="file" id="wg_bp" accept="image/*" style="display:none"></label><button id="wg_bc" class="__btn __btn_d" style="' + (c.bg ? '' : 'display:none') + '">移除壁纸</button></div></div>' +
        '<label style="display:flex;gap:6px;align-items:center;margin-top:12px;cursor:pointer;font-size:12px"><input type="checkbox" id="wg_an" ' + (anim ? 'checked' : '') + '> 平滑过渡动画</label>' +
        '<div style="text-align:center;margin-top:16px"><button id="wg_reset" class="__btn __btn_r">恢复默认</button></div>' +
      '</div>';
    b.appendChild(pn);
    $('__wbp_x').onclick = $('__wbp_ov').onclick = function () { pn.remove(); };
    $('wg_op').oninput = function () {
      var v = +this.value;
      b.style.setProperty('--g', v / 100);
      $('wg_op_v').textContent = v + '%';
      save('o', v);
    };
    $('wg_bp').onchange = function (e) {
      var f = e.target.files[0];
      if (!f) return;
      showCropper(f, function (dataUrl) {
        applyBg(dataUrl);
        save('bg', dataUrl);
        $('wg_bc').style.display = '';
      });
    };
    $('wg_bc').onclick = function () { applyBg(''); save('bg', ''); $('wg_bp').value = ''; $('wg_bc').style.display = 'none'; };
    $('wg_an').onchange = function () { b.classList.toggle('wb-anim', this.checked); save('an', this.checked ? 1 : 0); };
    $('wg_reset').onclick = function () { localStorage.removeItem(S); location.reload(); };
  }

  function init() {
    b = d.body;
    if (!b) return setTimeout(init, 50);
    var c = load(), op = c.o ?? 35, anim = c.an ?? 1;
    zm = c.z ?? 0;
    if (zm) {
      var chatF = (1 + zm * 0.08).toFixed(2);
      d.documentElement.style.setProperty('--wb-chat-zoom', chatF);
    }
    b.style.setProperty('--g', op / 100);
    b.classList.add('wr');
    if (anim) b.classList.add('wb-anim');
    if (c.bg) applyBg(c.bg);

    injectMenuItem();
    applyAvatar();
    d.addEventListener('click', function () { setTimeout(function () { injectMenuItem(); applyAvatar(); }, 50); });
    new MutationObserver(function () { injectMenuItem(); applyAvatar(); }).observe(b, { childList: true, subtree: true });
    setInterval(applyAvatar, 500);

    window.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      var now = Date.now();
      if (now - lastW < 120) return;
      lastW = now;
      triggerZoom(e.deltaY < 0 ? 'in' : 'out');
    }, { passive: false });

    d.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === '0' || e.code === 'Numpad0' || e.code === 'Digit0')) {
        e.preventDefault();
        triggerZoom('reset');
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        showPanel();
      }
    });
  }

  if (d.readyState !== 'loading') init();
  else d.addEventListener('DOMContentLoaded', init);
})();