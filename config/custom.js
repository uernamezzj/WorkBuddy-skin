;(function () {
  'use strict';

  /* ================================================================
     WorkBuddy Custom Skin v1.0 — 设置面板注入脚本
     在用户菜单中注入"外观"入口，提供完整的皮肤设置面板
     ================================================================ */

  const STORAGE_KEY = 'workbuddy_skin_settings';
  const PANEL_ID = 'wb-skin-settings-panel';
  const MENU_ITEM_ID = 'wb-skin-menu-item';

  /* ═══════════════════════════════════════════════════════════
     默认设置
     ═══════════════════════════════════════════════════════════ */
  const defaults = {
    glassEnabled: true,
    glassOpacity: 78,
    glassBlur: 16,
    bgImage: null,
    bgImagePreview: null,
    bgOpacity: 15,
    colorScheme: 'default', // default | cyberpunk | warm | macos
    fontCustom: false,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    fontSize: 13,
    fontMono: '"JetBrains Mono", "Fira Code", monospace',
    radiusCustom: false,
    radiusScale: 10,
    density: 'standard', // compact | standard | spacious
    animated: true,
    cleanGradient: true,
    focusedRings: true,
    themedSelection: true,
  };

  let settings = { ...defaults };

  /* ═══════════════════════════════════════════════════════════
     加载设置
     ═══════════════════════════════════════════════════════════ */
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        settings = { ...defaults, ...saved };
      }
    } catch (e) {
      settings = { ...defaults };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      // storage full or unavailable
    }
  }

  /* ═══════════════════════════════════════════════════════════
     应用设置到 DOM / CSS 变量
     ═══════════════════════════════════════════════════════════ */
  function applySettings() {
    const b = document.body;
    const r = document.documentElement;

    // 毛玻璃
    b.classList.toggle('wb-skin-glass-enabled', settings.glassEnabled);
    r.style.setProperty('--wb-skin-glass-opacity', settings.glassOpacity / 100);
    r.style.setProperty('--wb-skin-glass-blur', settings.glassBlur + 'px');

    // 背景壁纸
    if (settings.bgImage) {
      b.classList.add('wb-skin-has-bg');
      r.style.setProperty('--wb-skin-bg-image', `url(${settings.bgImage})`);
    } else {
      b.classList.remove('wb-skin-has-bg');
      r.style.setProperty('--wb-skin-bg-image', 'none');
    }
    r.style.setProperty('--wb-skin-bg-opacity', settings.bgOpacity / 100);

    // 配色方案
    ['cyberpunk', 'warm', 'macos'].forEach(s => b.classList.remove('wb-skin-' + s));
    b.classList.toggle('wb-skin-themed', settings.colorScheme !== 'default');
    if (settings.colorScheme !== 'default') {
      b.classList.add('wb-skin-' + settings.colorScheme);
    }

    // 字体
    b.classList.toggle('wb-skin-font-custom', settings.fontCustom);
    r.style.setProperty('--wb-skin-font-family', settings.fontFamily);
    r.style.setProperty('--wb-skin-font-size', settings.fontSize + 'px');
    r.style.setProperty('--wb-skin-font-mono', settings.fontMono);

    // 圆角
    b.classList.toggle('wb-skin-radius-custom', settings.radiusCustom);
    const radiusScale = settings.radiusScale / 10;
    r.style.setProperty('--wb-skin-radius-sm', Math.round(4 * radiusScale) + 'px');
    r.style.setProperty('--wb-skin-radius-md', Math.round(8 * radiusScale) + 'px');
    r.style.setProperty('--wb-skin-radius-lg', Math.round(12 * radiusScale) + 'px');
    r.style.setProperty('--wb-skin-radius-xl', Math.round(20 * radiusScale) + 'px');

    // 间距
    ['compact', 'spacious'].forEach(d => b.classList.remove('wb-skin-density-' + d));
    if (settings.density !== 'standard') {
      b.classList.add('wb-skin-density-' + settings.density);
    }

    // 微交互动效
    b.classList.toggle('wb-skin-animated', settings.animated);
    b.classList.toggle('wb-skin-clean', settings.cleanGradient);
    b.classList.toggle('wb-skin-focused', settings.focusedRings);

    saveSettings();
  }

  /* ═══════════════════════════════════════════════════════════
     创建设置面板 HTML
     ═══════════════════════════════════════════════════════════ */
  function createPanel() {
    // 移除旧面板
    const old = document.getElementById(PANEL_ID);
    if (old) old.remove();

    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.innerHTML = `
      <div class="wb-skin-panel-overlay"></div>
      <div class="wb-skin-panel">
        <div class="wb-skin-panel-header">
          <div class="wb-skin-panel-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
            </svg>
            <span>WorkBuddy 外观设置</span>
          </div>
          <button class="wb-skin-panel-close" title="关闭 (ESC)">&times;</button>
        </div>
        <div class="wb-skin-panel-body">

          <!-- 毛玻璃 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">毛玻璃效果</div>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-glass-toggle" ${settings.glassEnabled ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>启用毛玻璃</span>
            </label>
            <div class="wb-skin-slider-group" id="wb-skin-glass-sliders" style="${settings.glassEnabled ? '' : 'display:none'}">
              <div class="wb-skin-slider-item">
                <span>透明度</span>
                <input type="range" id="wb-skin-glass-opacity" min="30" max="100" value="${settings.glassOpacity}">
                <span class="wb-skin-val">${settings.glassOpacity}%</span>
              </div>
              <div class="wb-skin-slider-item">
                <span>模糊度</span>
                <input type="range" id="wb-skin-glass-blur" min="0" max="40" value="${settings.glassBlur}">
                <span class="wb-skin-val">${settings.glassBlur}px</span>
              </div>
            </div>
          </div>

          <!-- 背景壁纸 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">背景壁纸</div>
            <div class="wb-skin-bg-preview" id="wb-skin-bg-preview" style="${settings.bgImagePreview ? 'background-image:url(' + settings.bgImagePreview + ')' : ''}">
              ${settings.bgImagePreview ? '' : '<span>点击选择壁纸</span>'}
            </div>
            <div class="wb-skin-bg-actions">
              <button class="wb-skin-btn wb-skin-btn-sm" id="wb-skin-bg-pick">选择图片</button>
              <button class="wb-skin-btn wb-skin-btn-sm" id="wb-skin-bg-clear" style="${settings.bgImage ? '' : 'display:none'}">清除壁纸</button>
            </div>
            <div class="wb-skin-slider-item" id="wb-skin-bg-slider" style="${settings.bgImage ? '' : 'display:none'}">
              <span>不透明度</span>
              <input type="range" id="wb-skin-bg-opacity" min="5" max="50" value="${settings.bgOpacity}">
              <span class="wb-skin-val">${settings.bgOpacity}%</span>
            </div>
            <input type="file" id="wb-skin-bg-input" accept="image/*" style="display:none">
          </div>

          <!-- 配色方案 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">配色方案</div>
            <div class="wb-skin-color-schemes">
              ${[
                { id: 'default', name: '默认', colors: ['#4f8cff', '#50fa7b', '#ffffff'] },
                { id: 'cyberpunk', name: '赛博朋克', colors: ['#00f0ff', '#b400ff', '#0a0a1e'] },
                { id: 'warm', name: '暖色', colors: ['#e8784a', '#ffd166', '#fffaf5'] },
                { id: 'macos', name: 'macOS', colors: ['#0077ed', '#5ac8fa', '#f5f5f7'] },
              ].map(s => `
                <div class="wb-skin-scheme ${settings.colorScheme === s.id ? 'wb-skin-scheme--active' : ''}"
                     data-scheme="${s.id}" title="${s.name}">
                  ${s.colors.map(c => `<span style="background:${c}"></span>`).join('')}
                  <small>${s.name}</small>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- 字体 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">字体</div>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-font-toggle" ${settings.fontCustom ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>自定义字体</span>
            </label>
            <div id="wb-skin-font-options" style="${settings.fontCustom ? '' : 'display:none'}">
              <div class="wb-skin-field">
                <label>系统字体</label>
                <select id="wb-skin-font-family">
                  <option value='-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'>系统默认 (PingFang / 微软雅黑)</option>
                  <option value='"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif'>中文优先</option>
                  <option value='"Inter", -apple-system, BlinkMacSystemFont, sans-serif'>Inter (现代几何)</option>
                </select>
              </div>
              <div class="wb-skin-field">
                <label>代码字体</label>
                <select id="wb-skin-font-mono">
                  <option value='"JetBrains Mono", "Cascadia Code", "Fira Code", "SF Mono", monospace'>JetBrains Mono</option>
                  <option value='"Fira Code", "Cascadia Code", "JetBrains Mono", monospace'>Fira Code</option>
                  <option value='"Cascadia Code", "Fira Code", "JetBrains Mono", monospace'>Cascadia Code</option>
                  <option value='"SF Mono", "Menlo", "Monaco", monospace'>SF Mono / Menlo</option>
                </select>
              </div>
              <div class="wb-skin-slider-item">
                <span>字号</span>
                <input type="range" id="wb-skin-font-size" min="11" max="18" value="${settings.fontSize}">
                <span class="wb-skin-val">${settings.fontSize}px</span>
              </div>
            </div>
          </div>

          <!-- 圆角 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">圆角</div>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-radius-toggle" ${settings.radiusCustom ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>自定义圆角</span>
            </label>
            <div class="wb-skin-slider-item" id="wb-skin-radius-slider" style="${settings.radiusCustom ? '' : 'display:none'}">
              <span>圆角大小</span>
              <input type="range" id="wb-skin-radius-scale" min="5" max="20" value="${settings.radiusScale}">
              <span class="wb-skin-val">${settings.radiusScale}/10</span>
            </div>
          </div>

          <!-- 间距密度 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">间距密度</div>
            <div class="wb-skin-density-options">
              ${[
                { id: 'compact', name: '紧凑', desc: '信息密度更高' },
                { id: 'standard', name: '标准', desc: '默认间距' },
                { id: 'spacious', name: '宽松', desc: '更多留白' },
              ].map(d => `
                <label class="wb-skin-density-opt ${settings.density === d.id ? 'wb-skin-density-opt--active' : ''}">
                  <input type="radio" name="density" value="${d.id}" ${settings.density === d.id ? 'checked' : ''}>
                  <span>${d.name}</span>
                  <small>${d.desc}</small>
                </label>
              `).join('')}
            </div>
          </div>

          <!-- 微交互 -->
          <div class="wb-skin-section">
            <div class="wb-skin-section-title">微交互</div>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-animated-toggle" ${settings.animated ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>按钮悬停动效</span>
            </label>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-clean-toggle" ${settings.cleanGradient ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>去除底部渐变遮罩</span>
            </label>
            <label class="wb-skin-toggle">
              <input type="checkbox" id="wb-skin-focus-toggle" ${settings.focusedRings ? 'checked' : ''}>
              <span class="wb-skin-toggle-track"></span>
              <span>配色聚焦环</span>
            </label>
          </div>

          <!-- 重置 -->
          <div class="wb-skin-section wb-skin-reset-area">
            <button class="wb-skin-btn wb-skin-btn-reset" id="wb-skin-reset">恢复默认设置</button>
          </div>

        </div>
      </div>`;

    document.body.appendChild(panel);

    // 绑定事件
    bindPanelEvents(panel);
    return panel;
  }

  /* ═══════════════════════════════════════════════════════════
     面板 CSS 样式（内联注入）
     ═══════════════════════════════════════════════════════════ */
  function injectPanelCSS() {
    if (document.getElementById('wb-skin-panel-css')) return;
    const style = document.createElement('style');
    style.id = 'wb-skin-panel-css';
    style.textContent = `
      #${PANEL_ID} {
        position: fixed;
        inset: 0;
        z-index: 1000000;
        display: none;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      }
      #${PANEL_ID}.wb-skin-panel-open {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .wb-skin-panel-overlay {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        backdrop-filter: blur(2px);
        -webkit-backdrop-filter: blur(2px);
      }
      .wb-skin-panel {
        position: relative;
        width: 420px;
        max-height: 80vh;
        background: var(--vscode-editorWidget-background, #f8f8f8);
        color: var(--vscode-editorWidget-foreground, #3b3b3b);
        border: 1px solid var(--vscode-editorWidget-border, #c8c8c8);
        border-radius: 14px;
        box-shadow: 0 8px 40px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        animation: wb-skin-slide-in 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        font-size: 13px;
      }
      @keyframes wb-skin-slide-in {
        from { opacity: 0; transform: scale(0.95) translateY(-10px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .wb-skin-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 14px;
        flex-shrink: 0;
      }
      .wb-skin-panel-title {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 16px;
        font-weight: 600;
        color: var(--vscode-editor-foreground, #333);
      }
      .wb-skin-panel-close {
        width: 28px;
        height: 28px;
        border: none;
        background: none;
        font-size: 20px;
        cursor: pointer;
        color: var(--vscode-descriptionForeground, #717171);
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s;
      }
      .wb-skin-panel-close:hover {
        background: rgba(0,0,0,0.06);
        color: var(--vscode-editor-foreground, #333);
      }
      .wb-skin-panel-body {
        flex: 1;
        overflow-y: auto;
        padding: 0 20px 20px;
      }
      .wb-skin-section {
        margin-bottom: 20px;
      }
      .wb-skin-section-title {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--vscode-descriptionForeground, #999);
        margin-bottom: 10px;
        padding-bottom: 6px;
        border-bottom: 1px solid var(--vscode-textSeparator-foreground, rgba(0,0,0,0.08));
      }
      .wb-skin-toggle {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
        padding: 4px 0;
        font-size: 13px;
      }
      .wb-skin-toggle input[type="checkbox"] {
        display: none;
      }
      .wb-skin-toggle-track {
        width: 34px;
        height: 20px;
        background: rgba(120,120,128,0.2);
        border-radius: 10px;
        position: relative;
        transition: background 0.2s;
        flex-shrink: 0;
      }
      .wb-skin-toggle-track::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        background: white;
        border-radius: 50%;
        transition: transform 0.2s;
        box-shadow: 0 1px 3px rgba(0,0,0,0.15);
      }
      .wb-skin-toggle input:checked + .wb-skin-toggle-track {
        background: #4f8cff;
      }
      .wb-skin-toggle input:checked + .wb-skin-toggle-track::after {
        transform: translateX(14px);
      }
      .wb-skin-slider-group {
        margin-top: 8px;
      }
      .wb-skin-slider-item {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 6px 0;
        font-size: 12px;
      }
      .wb-skin-slider-item span:first-child {
        width: 50px;
        flex-shrink: 0;
        color: var(--vscode-descriptionForeground, #888);
      }
      .wb-skin-slider-item input[type="range"] {
        flex: 1;
        height: 4px;
        -webkit-appearance: none;
        appearance: none;
        background: rgba(120,120,128,0.2);
        border-radius: 2px;
        outline: none;
      }
      .wb-skin-slider-item input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: #4f8cff;
        cursor: pointer;
        box-shadow: 0 1px 3px rgba(0,0,0,0.15);
      }
      .wb-skin-val {
        width: 36px;
        text-align: right;
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
        color: var(--vscode-descriptionForeground, #888);
      }
      .wb-skin-bg-preview {
        width: 100%;
        height: 80px;
        border-radius: 8px;
        background: rgba(120,120,128,0.1);
        background-size: cover;
        background-position: center;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--vscode-descriptionForeground, #999);
        cursor: pointer;
        border: 1px dashed rgba(120,120,128,0.2);
        margin-bottom: 6px;
        transition: all 0.2s;
        font-size: 12px;
      }
      .wb-skin-bg-preview:hover {
        border-color: #4f8cff;
        background-color: rgba(79,140,255,0.05);
      }
      .wb-skin-bg-actions {
        display: flex;
        gap: 8px;
        margin-top: 6px;
      }
      .wb-skin-btn {
        padding: 5px 12px;
        border-radius: 6px;
        border: 1px solid var(--vscode-textSeparator-foreground, rgba(0,0,0,0.12));
        background: var(--vscode-button-secondaryBackground, #e8e8e8);
        color: var(--vscode-button-secondaryForeground, #333);
        cursor: pointer;
        font-size: 12px;
        transition: all 0.15s;
      }
      .wb-skin-btn:hover {
        background: var(--vscode-button-secondaryHoverBackground, #ddd);
      }
      .wb-skin-btn-sm {
        font-size: 11px;
        padding: 4px 10px;
      }
      .wb-skin-btn-reset {
        color: #e53935;
        border-color: rgba(229,57,53,0.2);
        background: rgba(229,57,53,0.05);
      }
      .wb-skin-btn-reset:hover {
        background: rgba(229,57,53,0.1);
      }
      .wb-skin-color-schemes {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
      }
      .wb-skin-scheme {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 10px 6px;
        border-radius: 8px;
        border: 2px solid transparent;
        cursor: pointer;
        transition: all 0.15s;
        font-size: 11px;
        color: var(--vscode-descriptionForeground, #888);
      }
      .wb-skin-scheme:hover {
        border-color: rgba(79,140,255,0.3);
        background: rgba(79,140,255,0.04);
      }
      .wb-skin-scheme--active {
        border-color: #4f8cff !important;
        background: rgba(79,140,255,0.06) !important;
      }
      .wb-skin-scheme span {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        display: inline-block;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      }
      .wb-skin-scheme span + span {
        margin-left: -6px;
      }
      .wb-skin-scheme small {
        font-size: 10px;
      }
      .wb-skin-field {
        margin: 8px 0;
      }
      .wb-skin-field label {
        display: block;
        font-size: 11px;
        color: var(--vscode-descriptionForeground, #888);
        margin-bottom: 4px;
      }
      .wb-skin-field select {
        width: 100%;
        padding: 6px 8px;
        border-radius: 6px;
        border: 1px solid var(--vscode-textSeparator-foreground, rgba(0,0,0,0.12));
        background: var(--vscode-input-background, #fff);
        color: var(--vscode-input-foreground, #333);
        font-size: 12px;
        outline: none;
      }
      .wb-skin-field select:focus {
        border-color: #4f8cff;
        box-shadow: 0 0 0 2px rgba(79,140,255,0.15);
      }
      .wb-skin-density-options {
        display: flex;
        gap: 8px;
      }
      .wb-skin-density-opt {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 10px;
        border-radius: 8px;
        border: 2px solid rgba(120,120,128,0.15);
        cursor: pointer;
        transition: all 0.15s;
      }
      .wb-skin-density-opt input { display: none; }
      .wb-skin-density-opt span {
        font-size: 13px;
        font-weight: 500;
      }
      .wb-skin-density-opt small {
        font-size: 10px;
        color: var(--vscode-descriptionForeground, #999);
      }
      .wb-skin-density-opt--active {
        border-color: #4f8cff !important;
        background: rgba(79,140,255,0.06) !important;
      }
      .wb-skin-reset-area {
        text-align: center;
        padding-top: 10px;
        border-top: 1px solid var(--vscode-textSeparator-foreground, rgba(0,0,0,0.08));
      }
    `;
    document.head.appendChild(style);
  }

  /* ═══════════════════════════════════════════════════════════
     面板事件绑定
     ═══════════════════════════════════════════════════════════ */
  function bindPanelEvents(panel) {
    const overlay = panel.querySelector('.wb-skin-panel-overlay');
    const closeBtn = panel.querySelector('.wb-skin-panel-close');

    function close() {
      panel.classList.remove('wb-skin-panel-open');
    }

    overlay.addEventListener('click', close);
    closeBtn.addEventListener('click', close);

    // ESC 关闭
    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape' && panel.classList.contains('wb-skin-panel-open')) {
        close();
      }
    });

    // 毛玻璃开关
    const glassToggle = panel.querySelector('#wb-skin-glass-toggle');
    const glassSliders = panel.querySelector('#wb-skin-glass-sliders');
    glassToggle.addEventListener('change', () => {
      settings.glassEnabled = glassToggle.checked;
      glassSliders.style.display = glassToggle.checked ? '' : 'none';
      applySettings();
    });

    // 毛玻璃滑条
    panel.querySelector('#wb-skin-glass-opacity').addEventListener('input', function () {
      settings.glassOpacity = parseInt(this.value);
      this.nextElementSibling.textContent = this.value + '%';
      applySettings();
    });
    panel.querySelector('#wb-skin-glass-blur').addEventListener('input', function () {
      settings.glassBlur = parseInt(this.value);
      this.nextElementSibling.textContent = this.value + 'px';
      applySettings();
    });

    // 壁纸
    const bgInput = panel.querySelector('#wb-skin-bg-input');
    const bgPreview = panel.querySelector('#wb-skin-bg-preview');
    const bgSlider = panel.querySelector('#wb-skin-bg-slider');
    const bgClear = panel.querySelector('#wb-skin-bg-clear');

    panel.querySelector('#wb-skin-bg-pick').addEventListener('click', () => bgInput.click());
    bgPreview.addEventListener('click', () => bgInput.click());

    bgInput.addEventListener('change', () => {
      const file = bgInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        settings.bgImage = reader.result;
        settings.bgImagePreview = reader.result;
        bgPreview.style.backgroundImage = `url(${reader.result})`;
        bgPreview.innerHTML = '';
        bgSlider.style.display = '';
        bgClear.style.display = '';
        applySettings();
      };
      reader.readAsDataURL(file);
    });

    bgClear.addEventListener('click', () => {
      settings.bgImage = null;
      settings.bgImagePreview = null;
      bgPreview.style.backgroundImage = '';
      bgPreview.innerHTML = '<span>点击选择壁纸</span>';
      bgSlider.style.display = 'none';
      bgClear.style.display = 'none';
      applySettings();
    });

    panel.querySelector('#wb-skin-bg-opacity').addEventListener('input', function () {
      settings.bgOpacity = parseInt(this.value);
      this.nextElementSibling.textContent = this.value + '%';
      applySettings();
    });

    // 配色方案
    panel.querySelectorAll('.wb-skin-scheme').forEach(el => {
      el.addEventListener('click', () => {
        panel.querySelectorAll('.wb-skin-scheme').forEach(e => e.classList.remove('wb-skin-scheme--active'));
        el.classList.add('wb-skin-scheme--active');
        settings.colorScheme = el.dataset.scheme;
        applySettings();
      });
    });

    // 字体
    const fontToggle = panel.querySelector('#wb-skin-font-toggle');
    const fontOptions = panel.querySelector('#wb-skin-font-options');
    fontToggle.addEventListener('change', () => {
      settings.fontCustom = fontToggle.checked;
      fontOptions.style.display = fontToggle.checked ? '' : 'none';
      applySettings();
    });
    panel.querySelector('#wb-skin-font-family').addEventListener('change', function () {
      settings.fontFamily = this.value;
      applySettings();
    });
    panel.querySelector('#wb-skin-font-mono').addEventListener('change', function () {
      settings.fontMono = this.value;
      applySettings();
    });
    panel.querySelector('#wb-skin-font-size').addEventListener('input', function () {
      settings.fontSize = parseInt(this.value);
      this.nextElementSibling.textContent = this.value + 'px';
      applySettings();
    });

    // 设置初始 select 值
    panel.querySelector('#wb-skin-font-family').value = settings.fontFamily;
    panel.querySelector('#wb-skin-font-mono').value = settings.fontMono;

    // 圆角
    const radiusToggle = panel.querySelector('#wb-skin-radius-toggle');
    const radiusSlider = panel.querySelector('#wb-skin-radius-slider');
    radiusToggle.addEventListener('change', () => {
      settings.radiusCustom = radiusToggle.checked;
      radiusSlider.style.display = radiusToggle.checked ? '' : 'none';
      applySettings();
    });
    panel.querySelector('#wb-skin-radius-scale').addEventListener('input', function () {
      settings.radiusScale = parseInt(this.value);
      this.nextElementSibling.textContent = this.value + '/10';
      applySettings();
    });

    // 间距密度
    panel.querySelectorAll('input[name="density"]').forEach(r => {
      r.addEventListener('change', function () {
        panel.querySelectorAll('.wb-skin-density-opt').forEach(e => e.classList.remove('wb-skin-density-opt--active'));
        this.closest('.wb-skin-density-opt').classList.add('wb-skin-density-opt--active');
        settings.density = this.value;
        applySettings();
      });
    });

    // 微交互
    panel.querySelector('#wb-skin-animated-toggle').addEventListener('change', function () {
      settings.animated = this.checked;
      applySettings();
    });
    panel.querySelector('#wb-skin-clean-toggle').addEventListener('change', function () {
      settings.cleanGradient = this.checked;
      applySettings();
    });
    panel.querySelector('#wb-skin-focus-toggle').addEventListener('change', function () {
      settings.focusedRings = this.checked;
      applySettings();
    });

    // 重置
    panel.querySelector('#wb-skin-reset').addEventListener('click', () => {
      if (confirm('确定恢复所有外观设置为默认值？')) {
        settings = { ...defaults };
        applySettings();
        panel.remove();
        createPanel();
        // 不需要重新显示，关闭后面板已销毁
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════
     注入"外观"菜单项到用户菜单
     ═══════════════════════════════════════════════════════════ */
  function injectMenuItem() {
    // 使用 MutationObserver 监听用户菜单的出现
    const observer = new MutationObserver(() => {
      // 尝试多种方式找到用户下拉菜单
      const menuItems = document.querySelectorAll('.user-menu-item');
      if (menuItems.length === 0) return;

      // 检查是否已经注入了
      if (document.getElementById(MENU_ITEM_ID)) {
        // 已注入就不再重复
        return;
      }
      // 但也要检查旧的注入是否还在DOM中
      const existing = document.getElementById(MENU_ITEM_ID);
      if (existing) return;

      // 找到菜单列表容器
      let menuContainer = document.querySelector('.wb-dropdown__list');
      if (!menuContainer) {
        // 可能使用其他容器
        for (const item of menuItems) {
          if (item.parentElement && item.parentElement.classList.length === 0) {
            menuContainer = item.parentElement;
            break;
          }
        }
      }
      if (!menuContainer) {
        // fallback: 使用第一个menu-item的父元素
        menuContainer = menuItems[0].parentElement;
      }

      if (!menuContainer) return;

      // 查找是否已有分隔线（在最后几个item之前插入）
      const separators = menuContainer.querySelectorAll('.user-menu-separator');
      let insertBefore = null;
      if (separators.length > 0) {
        insertBefore = separators[separators.length - 1];
      } else {
        // 没有分隔线就追加到最后
        insertBefore = null;
      }

      // 创建外观菜单项
      const menuItem = document.createElement('div');
      menuItem.id = MENU_ITEM_ID;
      menuItem.className = 'user-menu-item';
      menuItem.setAttribute('role', 'menuitem');
      menuItem.setAttribute('tabindex', '0');
      menuItem.innerHTML = `
        <span class="user-menu-item-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
            <path d="M2 12h20"/>
          </svg>
        </span>
        <span class="user-menu-item-label">外观</span>
      `;

      menuItem.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        openPanel();
      });

      if (insertBefore) {
        menuContainer.insertBefore(menuItem, insertBefore);
      } else {
        menuContainer.appendChild(menuItem);
      }
    });

    // 监听整个 body 的子节点变化
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /* ═══════════════════════════════════════════════════════════
     打开面板
     ═══════════════════════════════════════════════════════════ */
  function openPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (!panel) {
      injectPanelCSS();
      panel = createPanel();
    }
    // 重新创建以确保UI反映最新设置
    panel.remove();
    panel = createPanel();
    panel.classList.add('wb-skin-panel-open');
  }

  /* ═══════════════════════════════════════════════════════════
     初始化
     ═══════════════════════════════════════════════════════════ */
  function init() {
    loadSettings();
    injectPanelCSS();
    applySettings();

    // 等 DOM 稳定后再注入菜单项
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(injectMenuItem, 1500);
      });
    } else {
      setTimeout(injectMenuItem, 1500);
    }

    // 持续尝试注入（处理 SPA 路由切换等场景）
    let attempts = 0;
    const maxAttempts = 20;
    const retryInterval = setInterval(() => {
      attempts++;
      const existing = document.getElementById(MENU_ITEM_ID);
      if (!existing && document.querySelectorAll('.user-menu-item').length > 0) {
        injectMenuItem();
        // 重新触发 observer
      }
      if (existing || attempts >= maxAttempts) {
        clearInterval(retryInterval);
      }
    }, 2000);
  }

  init();
})();
