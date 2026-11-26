(() => {
    const STORAGE_KEY = 'wb_skin_v1';
    const STYLE_ID = 'wb-skin-style';
    const d = document;
    const de = d.documentElement;
    const L = localStorage;
    const cfg = window.__WB_CDP_CONFIG__ || {};
    const { max, min, round } = Math;

    // 幂等校验：相同版本包且样式节点完好时跳过重复挂载
    if (
        cfg.hash &&
        window.__WB_CDP_SKIN_HASH__ === cfg.hash &&
        window.__WB_CDP_SKIN_READY__ &&
        d.getElementById(STYLE_ID)
    ) {
        return 'already-mounted';
    }

    // 热更新前先干净卸载旧实例
    if (typeof window.__wbSkinRemove === 'function') {
        try {
            window.__wbSkinRemove();
        } catch {}
    }

    const cleanups = [];
    let lastW = 0;
    let fs = 1;
    let _zt = null;

    const $ = (id) => d.getElementById(id);
    const qs = (sel, p = d) => p.querySelector(sel);
    const sp = (el, k, v) => el && (el.style || el).setProperty(k, v);
    const rp = (el, k) => el && el.style && el.style.removeProperty(k);
    const ce = (tag) => d.createElement(tag);
    const on = (el, ev, fn, opts) => {
        el.addEventListener(ev, fn, opts);
        cleanups.push(() => el.removeEventListener(ev, fn, opts));
    };

    const load = () => {
        try {
            return JSON.parse(L[STORAGE_KEY] || '{}');
        } catch {
            return {};
        }
    };

    const save = (k, v) => {
        const s = load();
        s[k] = v;
        try {
            L[STORAGE_KEY] = JSON.stringify(s);
        } catch {}
    };

    const ensureStyle = () => {
        let styleEl = $(STYLE_ID);
        if (!styleEl) {
            styleEl = ce('style');
            styleEl.id = STYLE_ID;
        }
        if (typeof cfg.css === 'string' && styleEl.textContent !== cfg.css) {
            styleEl.textContent = cfg.css;
        }
        const host = d.head || de;
        if (host && styleEl.parentNode !== host) {
            host.appendChild(styleEl);
        }
    };

    // 在 document_start 阶段即写入样式以消除首屏闪烁
    ensureStyle();

    const showTip = (t) => {
        const b = d.body;
        if (!b) return;
        let el = $('__zt') || ce('div');
        el.id = '__zt';
        if (!el.parentNode) b.appendChild(el);
        el.textContent = t;
        el.style.opacity = 1;
        clearTimeout(_zt);
        _zt = setTimeout(() => {
            if (el) el.style.opacity = 0;
        }, 800);
    };

    const applyFs = (s, silent) => {
        fs = max(0.7, min(1.8, s));
        sp(de, '--wb-font-scale', fs.toFixed(2));
        save('fs', fs);
        if (!silent) showTip('字体缩放: ' + round(fs * 100) + '%');
    };

    const zoom = (dir) => applyFs(dir === 0 ? 1 : fs + (dir > 0 ? 0.08 : -0.08));

    const applyBg = (src) => {
        const b = d.body;
        if (!b) return;
        let bg = $('__wbs_bg');
        if (src) {
            b.classList.add('wb-hasbg');
            if (!bg) {
                bg = ce('img');
                bg.id = '__wbs_bg';
                b.insertBefore(bg, b.firstChild);
            }
            if (bg.src !== src) bg.src = src;
        } else {
            b.classList.remove('wb-hasbg');
            if (bg) bg.remove();
        }
    };

    const showCropper = (file, cb) => {
        const b = d.body;
        if (!b) return;
        const r = new FileReader();
        r.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const iw = img.naturalWidth;
                const ih = img.naturalHeight;
                const sw = screen.width || 1920;
                const sh = screen.height || 1080;
                const asp = sw / sh;
                const tw = min(sw, 2560);
                const th = round(tw / asp);
                const m = ce('div');
                m.className = '__p';
                m.innerHTML =
                    '<div class="__po"></div>' +
                    '<div class="__pb">' +
                    '<div class="__ph"><b>裁剪壁纸</b><span id="__cx" style="cursor:pointer;font-size:18px">&times;</span></div>' +
                    '<div class="__carea" id="__ca"><img id="__ci"><div id="__wbc_b"><div class="__cgrid"></div></div></div>' +
                    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">' +
                    '<button id="__cc" class="__btn __btn_d">取消</button>' +
                    '<button id="__co" class="__btn __btn_p">应用</button>' +
                    '</div></div>';
                b.appendChild(m);
                const area = $('__ca');
                const cImg = $('__ci');
                const box = $('__wbc_b');
                cImg.src = e.target.result;

                const sc = min(520 / iw, 320 / ih, 1);
                const pw = round(iw * sc);
                const ph = round(ih * sc);
                cImg.style.width = area.style.width = pw + 'px';
                cImg.style.height = area.style.height = ph + 'px';

                const maxBw = pw / ph > asp ? round(ph * asp) : pw;
                const maxBh = pw / ph > asp ? ph : round(pw / asp);
                const minBw = min(60, maxBw);
                let bw = maxBw;
                let bh = maxBh;
                let bx = round((pw - bw) / 2);
                let by = round((ph - bh) / 2);

                const upd = () => {
                    box.style.cssText = 'left:' + bx + 'px;top:' + by + 'px;width:' + bw + 'px;height:' + bh + 'px;';
                };
                upd();

                let drag = 0;
                let sx = 0;
                let sy = 0;
                let ox = 0;
                let oy = 0;

                const onMove = (ev) => {
                    if (!drag) return;
                    bx = max(0, min(pw - bw, ox + ev.clientX - sx));
                    by = max(0, min(ph - bh, oy + ev.clientY - sy));
                    upd();
                };
                const onUp = () => {
                    drag = 0;
                };
                box.onmousedown = (ev) => {
                    ev.preventDefault();
                    drag = 1;
                    sx = ev.clientX;
                    sy = ev.clientY;
                    ox = bx;
                    oy = by;
                };
                d.addEventListener('mousemove', onMove);
                d.addEventListener('mouseup', onUp);

                area.onwheel = (ev) => {
                    ev.preventDefault();
                    let nbw = ev.deltaY < 0 ? min(maxBw, round(bw * 1.08)) : max(minBw, round(bw * 0.92));
                    let nbh = round(nbw / asp);
                    if (nbh > maxBh) {
                        nbh = maxBh;
                        nbw = round(nbh * asp);
                    }
                    if (nbw !== bw) {
                        const rc = area.getBoundingClientRect();
                        const cx = ev.clientX - rc.left;
                        const cy = ev.clientY - rc.top;
                        bx = max(0, min(pw - nbw, round(cx - ((cx - bx) / bw) * nbw)));
                        by = max(0, min(ph - nbh, round(cy - ((cy - by) / bh) * nbh)));
                        bw = nbw;
                        bh = nbh;
                        upd();
                    }
                };
                area.ondblclick = () => {
                    bw = maxBw;
                    bh = maxBh;
                    bx = round((pw - bw) / 2);
                    by = round((ph - bh) / 2);
                    upd();
                };

                const close = () => {
                    d.removeEventListener('mousemove', onMove);
                    d.removeEventListener('mouseup', onUp);
                    m.remove();
                };
                $('__cx').onclick = $('__cc').onclick = close;
                $('__co').onclick = () => {
                    const f = iw / pw;
                    const cv = ce('canvas');
                    cv.width = tw;
                    cv.height = th;
                    cv.getContext('2d').drawImage(img, round(bx * f), round(by * f), round(bw * f), round(bh * f), 0, 0, tw, th);
                    const res = cv.toDataURL('image/jpeg', 0.82);
                    close();
                    cb(res);
                };
            };
            img.src = e.target.result;
        };
        r.readAsDataURL(file);
    };

    const applySettingsFromStorage = () => {
        const b = d.body;
        if (!b) return;
        const c = load();
        const op = c.o ?? 35;
        const bl = c.bl ?? 0;
        const anim = c.an ?? 1;
        sp(b, '--g', op / 100);
        sp(de, '--b', bl + 'px');
        sp(b, '--b', bl + 'px');
        b.classList.add('wr');
        b.classList.toggle('wb-anim', !!anim);
        const bg = c.bg === 'none' ? '' : (c.bg || cfg.defaultBg || '');
        applyBg(bg);
        if (c.fs) applyFs(c.fs, true);
        else {
            fs = 1;
            sp(de, '--wb-font-scale', '1');
        }
    };

    const showPanel = () => {
        const b = d.body;
        if (!b) return;
        const old = $('__wbp');
        if (old) {
            old.remove();
            return;
        }
        const c = load();
        const op = c.o ?? 35;
        const bl = c.bl ?? 0;
        const anim = c.an ?? 1;
        const row = (id, l, v, u, m) =>
            '<div class="__row"><div class="__row-header"><span>' +
            l +
            '</span><span id="' +
            id +
            '_v">' +
            v +
            u +
            '</span></div><input type="range" id="' +
            id +
            '" min="0" max="' +
            m +
            '" value="' +
            v +
            '"></div>';

        const hasEffectiveBg = c.bg !== 'none' && Boolean(c.bg || cfg.defaultBg);

        const pn = ce('div');
        pn.id = '__wbp';
        pn.className = '__p';
        pn.innerHTML =
            '<div class="__po" id="__wbp_ov"></div><div class="__pb">' +
            '<div class="__ph"><b>皮肤外观设置 · CDP</b><span id="__wbp_x" style="cursor:pointer;font-size:18px">&times;</span></div>' +
            row('wg_op', '遮罩不透明度', op, '%', 100) +
            row('wg_bl', '毛玻璃模糊', bl, 'px', 40) +
            '<div class="__hr"></div>' +
            '<div><div class="__row-header">背景壁纸</div><div style="display:flex;gap:8px">' +
            '<label class="__btn __btn_p">更换壁纸<input type="file" id="wg_bp" accept="image/*" style="display:none"></label>' +
            '<button id="wg_bc" class="__btn __btn_d" style="' +
            (hasEffectiveBg ? '' : 'display:none') +
            '">清除壁纸</button></div></div>' +
            '<label style="display:flex;align-items:center;gap:6px;margin-top:8px"><input type="checkbox" id="wg_an" ' +
            (anim ? 'checked' : '') +
            '> 平滑过渡</label>' +
            '<div style="margin-top:12px;text-align:right"><button id="wg_reset" class="__btn __btn_r">恢复默认</button></div>' +
            '</div>';
        b.appendChild(pn);

        $('__wbp_x').onclick = $('__wbp_ov').onclick = () => pn.remove();
        $('wg_op').oninput = function () {
            const v = +this.value;
            sp(b, '--g', v / 100);
            $('wg_op_v').textContent = v + '%';
            save('o', v);
        };
        $('wg_bl').oninput = function () {
            const v = +this.value;
            sp(de, '--b', v + 'px');
            sp(b, '--b', v + 'px');
            $('wg_bl_v').textContent = v + 'px';
            save('bl', v);
        };
        $('wg_bp').onchange = (e) => {
            const f = e.target.files[0];
            if (!f) return;
            showCropper(f, (dataUrl) => {
                applyBg(dataUrl);
                save('bg', dataUrl);
                $('wg_bc').style.display = '';
            });
        };
        $('wg_bc').onclick = () => {
            applyBg('');
            save('bg', 'none');
            $('wg_bp').value = '';
            $('wg_bc').style.display = 'none';
        };
        $('wg_an').onchange = function () {
            b.classList.toggle('wb-anim', this.checked);
            save('an', this.checked ? 1 : 0);
        };
        $('wg_reset').onclick = () => {
            delete L[STORAGE_KEY];
            applySettingsFromStorage();
            pn.remove();
            showTip('已恢复默认外观设置');
        };
    };

    const injectMenu = () => {
        if ($('__wbs')) return;
        const p = qs('.user-menu-items') || qs('.user-menu-popover');
        const footer = qs('.user-menu-footer');
        if (!p && !footer) return;
        const isMac = /mac/i.test(navigator.platform || navigator.userAgent || '');
        const it = ce('div');
        it.id = '__wbs';
        it.className = 'user-menu-item';
        it.innerHTML =
            '<span>🎨</span><span style="flex:1">外观与壁纸设置</span><span style="color:#94a3b8">' +
            (isMac ? '⌘⇧S' : 'Ctrl+Shift+S') +
            '</span>';
        it.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            showPanel();
        };
        if (footer && footer.parentNode) {
            footer.parentNode.insertBefore(it, footer);
        } else {
            p.appendChild(it);
        }
    };

    const getRowProps = (r) => {
        const fk = Object.keys(r).find((k) => k.startsWith('__reactFiber$'));
        let f = fk && r[fk];
        for (let i = 0; i < 8 && f; i++, f = f.return) {
            const m = f.memoizedProps;
            if (m && m.handleNewConversation && m.row && m.row.subfolder) return m;
        }
        return null;
    };

    const mountBody = () => {
        const b = d.body;
        if (!b) {
            const t = setTimeout(mountBody, 50);
            cleanups.push(() => clearTimeout(t));
            return;
        }

        ensureStyle();
        applySettingsFromStorage();

        let menuTimer = null;
        on(d, 'click', () => {
            clearTimeout(menuTimer);
            menuTimer = setTimeout(injectMenu, 50);
        });
        cleanups.push(() => clearTimeout(menuTimer));

        const mo = new MutationObserver(() => {
            injectMenu();
            if (!$(STYLE_ID)) ensureStyle();
        });
        mo.observe(b, { childList: true, subtree: true });
        cleanups.push(() => mo.disconnect());

        on(
            window,
            'wheel',
            (e) => {
                if (!e.ctrlKey && !e.metaKey) return;
                e.preventDefault();
                e.stopPropagation();
                const now = Date.now();
                if (now - lastW < 60) return;
                lastW = now;
                zoom(e.deltaY < 0 ? 1 : -1);
            },
            { passive: false, capture: true }
        );

        on(
            d,
            'wheel',
            (e) => {
                if (e.ctrlKey || e.metaKey || !e.target || !e.target.closest) return;
                const cl = e.target.closest('.conversation-sidebar,.conversation-list,[data-view-id="sidebar"]');
                if (!cl) return;
                const clc = qs('.conversation-list-content', cl);
                if (!clc || clc.scrollHeight <= clc.clientHeight) return;
                if (!clc.contains(e.target)) clc.scrollTop += e.deltaY;
            },
            { passive: true }
        );

        on(
            d,
            'mouseover',
            (e) => {
                const r = e.target && e.target.closest && e.target.closest('.flat-subfolder-row');
                if (!r || qs('.workspace-new-task-button', r)) return;
                const mb = qs('.workspace-more-button,.workspace-context-action-button', r);
                const p = mb && getRowProps(r);
                if (!p || p.row.subfolder.kind !== 'workdir' || !p.row.groupValue) return;

                const b2 = mb.cloneNode(false);
                b2.className = mb.className.replace(/workspace-(more|context-action)-button/, 'workspace-new-task-button');
                b2.dataset.wbSkin = '1';
                b2.title = '新建任务';
                b2.setAttribute('aria-label', '新建任务');
                b2.innerHTML = '<svg viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5"><path d="M8 3v10M3 8h10"/></svg>';
                b2.onclick = (ev) => {
                    ev.stopPropagation();
                    ev.preventDefault();
                    const curR = b2.closest('.flat-subfolder-row');
                    const cp = curR && getRowProps(curR);
                    const cwd = cp && cp.row && cp.row.groupValue;
                    if (!cwd) return;
                    (cp.checkFolderExists ? Promise.resolve(cp.checkFolderExists(cwd)) : Promise.resolve(true)).then((ok) => {
                        if (!ok) return;
                        Promise.resolve(cp.handleNewConversation(cwd)).then(() => {
                            const bindTimer = setTimeout(() => {
                                const pk = qs('[class*="workspace-picker"]');
                                if (!pk) return;
                                const pfk = Object.keys(pk).find((k) => k.startsWith('__reactFiber$'));
                                let pf = pfk && pk[pfk];
                                let st = null;
                                let wp = null;
                                for (let i = 0; i < 20 && pf; i++, pf = pf.return) {
                                    const m = pf.memoizedProps;
                                    if (m && m.store && !st) st = m.store;
                                    if (m && m.providers && m.providers.workspace && !wp) wp = m.providers.workspace;
                                }
                                const sid = '__wb_pending_local_folder_space__';
                                if (st && st.api && st.api.setSpace) st.api.setSpace(sid, cwd);
                                if (wp && wp.onSpaceChange) wp.onSpaceChange(sid, cwd);
                            }, 120);
                            cleanups.push(() => clearTimeout(bindTimer));
                        });
                    });
                };
                const tr = mb.closest('.workspace-more-trigger') || mb;
                tr.parentNode.insertBefore(b2, tr);
            },
            true
        );

        on(
            d,
            'keydown',
            (e) => {
                if (!e.ctrlKey && !e.metaKey) return;
                if (e.key === '0' && !e.shiftKey) {
                    e.preventDefault();
                    zoom(0);
                } else if (e.shiftKey && e.key.toUpperCase() === 'S') {
                    e.preventDefault();
                    showPanel();
                }
            },
            true
        );

        window.__WB_CDP_SKIN_READY__ = true;
        window.__WB_CDP_SKIN_HASH__ = cfg.hash || 'dev';
    };

    window.__wbSkinShowPanel = showPanel;
    window.__wbSkinRemove = () => {
        clearTimeout(_zt);
        while (cleanups.length) {
            const fn = cleanups.pop();
            try {
                fn();
            } catch {}
        }
        ['wb-skin-style', '__wbs_bg', '__zt', '__wbp', '__wbs'].forEach((id) => {
            const el = $(id);
            if (el) el.remove();
        });
        d.querySelectorAll('.workspace-new-task-button[data-wb-skin="1"]').forEach((el) => el.remove());
        if (d.body) {
            d.body.classList.remove('wb-hasbg', 'wr', 'wb-anim');
            rp(d.body, '--g');
            rp(d.body, '--b');
            rp(d.body, '--wb-font-scale');
        }
        rp(de, '--b');
        rp(de, '--wb-font-scale');
        window.__WB_CDP_SKIN_READY__ = false;
        delete window.__WB_CDP_SKIN_HASH__;
        delete window.__wbSkinShowPanel;
        return 'removed';
    };

    if (d.readyState !== 'loading') {
        mountBody();
    } else {
        on(d, 'DOMContentLoaded', mountBody, { once: true });
    }
    return 'mounted';
})();
