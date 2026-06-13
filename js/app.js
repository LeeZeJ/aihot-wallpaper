/**
 * 主应用入口模块
 * 初始化所有子系统，协调数据流和交互
 * 支持 Lively Wallpaper 和 Wallpaper Engine 双引擎
 */

// ★ 修复1：Wallpaper Engine 要求 wallpaperPropertyListener 必须在脚本解析早期就存在于全局
// 使用 var 而非 let/const 确保变量提升，在 app.js 解析时立即可见
var wallpaperPropertyListener = {
  applyUserProperties: function(properties) {
    // ★ 修复4：JSON.stringify 可能抛出异常，放在 try/catch 内
    var props = {};
    try {
      console.log('[App] WE applyUserProperties:', JSON.stringify(properties));
    } catch(e) { /* ignore stringify error */ }
    for (var key in properties) {
      if (properties.hasOwnProperty(key) && properties[key] !== undefined) {
        props[key] = properties[key].value !== undefined ? properties[key].value : properties[key];
      }
    }
    try {
      if (typeof App !== 'undefined' && App.applyProps) {
        App.applyProps(props);
      } else {
        // App 尚未初始化，缓存属性值
        window.__pendingWEProps = props;
      }
    } catch(e) { console.error('[App] applyProps error:', e); }
  }
};

const App = (() => {
  'use strict';

  /** 当前选中的分类 */
  let _currentCategory = 'selected';

  /** 当前视图模式: 'items' | 'daily' */
  let _viewMode = 'items';

  /** 是否正在加载 */
  let _isLoading = false;

  /** 配置项（默认值必须与 project.json 一致） */
  let _config = {
    contentWidth: 720,
    contentHeight: 50,
    fontSize: 50,
    refreshInterval: 30,
    maxItems: 20,
    cardOpacity: 0.85,
    showClock: true,
    accentColor: '0,170,255',
    autoScroll: true,
    scrollSpeed: 1.0
  };

  /**
   * 应用初始化
   */
  async function init() {
    // ★ 修复2：优先应用 WE 缓存的属性值（在 await refresh 之前）
    if (window.__pendingWEProps) {
      console.log('[App] Applying pending WE props before init:', window.__pendingWEProps);
      applyProps(window.__pendingWEProps);
      delete window.__pendingWEProps;
    }

    // 1. 初始化渲染器
    Renderer.init();

    // 2. 初始化粒子背景
    Particles.init();

    // 3. 绑定事件
    bindEvents();

    // 4. 初始化调度器
    Scheduler.init(refresh, _config.refreshInterval * 60 * 1000);

    // 5. 首次加载数据
    await refresh();

    // 6. 启动调度
    Scheduler.start();

    // 7. 用全部配置初始化样式（仅在 WE 未推送过属性时生效）
    // 使用 _config 当前值（可能已被 WE 更新）
    applyProps({ 
      contentWidth: _config.contentWidth,
      contentHeight: _config.contentHeight,
      fontSize: _config.fontSize,
      cardOpacity: _config.cardOpacity,
      accentColor: _config.accentColor,
      showClock: _config.showClock,
      refreshInterval: _config.refreshInterval,
      maxItems: _config.maxItems,
      autoScroll: _config.autoScroll,
      scrollSpeed: _config.scrollSpeed
    });
  }

  /**
   * 应用属性值到配置和 CSS
   */
  function applyProps(props) {
    if (!props) return;

    // 辅助：COM 桥接可能传字符串，统一转数字
    function _num(v) {
      if (typeof v === 'number') return v;
      if (typeof v === 'string' && v !== '') { const n = Number(v); return isNaN(n) ? null : n; }
      return null;
    }

    console.log('[App] applyProps received:', props);

    // 内容宽度
    {
      const v = _num(props.contentWidth);
      if (v !== null) {
        _config.contentWidth = v;
        document.documentElement.style.setProperty('--content-width', v + 'px');
        console.log('[App] contentWidth applied:', v);
      }
    }
    // 卡片内容密度
    {
      const v = _num(props.contentHeight);
      if (v !== null) {
        _config.contentHeight = v;
        let titleLines, summaryLines, padding;
        if (v <= 20) {
          titleLines = 1; summaryLines = 0; padding = '6px 12px';
        } else if (v <= 35) {
          titleLines = 1; summaryLines = 1; padding = '8px 14px';
        } else if (v <= 65) {
          titleLines = 2; summaryLines = 2; padding = '14px 16px';
        } else if (v <= 80) {
          titleLines = 2; summaryLines = 3; padding = '16px 18px';
        } else {
          titleLines = 3; summaryLines = 3; padding = '18px 20px';
        }
        document.documentElement.style.setProperty('--title-lines', titleLines);
        document.documentElement.style.setProperty('--summary-lines', summaryLines);
        document.documentElement.style.setProperty('--card-padding', padding);
        const summaryEls = document.querySelectorAll('.card-summary');
        summaryEls.forEach(el => {
          el.style.display = summaryLines === 0 ? 'none' : '-webkit-box';
        });
        console.log('[App] contentHeight applied: density=' + v + ', title=' + titleLines + 'lines, summary=' + summaryLines + 'lines');
      }
    }
    // 字体大小
    {
      const v = _num(props.fontSize);
      if (v !== null) {
        _config.fontSize = v;
        const fontScale = v / 50;
        document.documentElement.style.setProperty('--font-scale', fontScale);
        console.log('[App] fontSize applied:', v, '→ font-scale:', fontScale);
      }
    }
    // 刷新间隔
    {
      const v = _num(props.refreshInterval);
      if (v !== null) {
        _config.refreshInterval = v;
        Scheduler.setInterval(v);
      }
    }
    // 显示条数
    {
      const v = _num(props.maxItems);
      if (v !== null) {
        _config.maxItems = v;
      }
    }
    // 卡片透明度
    {
      const v = _num(props.cardOpacity);
      if (v !== null) {
        _config.cardOpacity = v;
        // 更新 CSS 变量，卡片会自动应用新透明度
        document.documentElement.style.setProperty('--card-opacity-val', v);
      }
    }
    // 显示时钟 (COM bridge may pass 0/1 instead of true/false)
    if (props.showClock !== undefined) {
      const v = typeof props.showClock === 'boolean' ? props.showClock : !!props.showClock;
      _config.showClock = v;
      const clockEl = document.getElementById('clock');
      const dateEl = document.getElementById('date');
      if (clockEl) clockEl.style.display = v ? '' : 'none';
      if (dateEl) dateEl.style.display = v ? '' : 'none';
    }
    // 主题色
    if (props.accentColor !== undefined && props.accentColor !== null) {
      let rgb = String(props.accentColor);
      // Wallpaper Engine 格式："0 0.67 1"（空格分隔的 0~1 浮点数）
      if (rgb.indexOf(' ') !== -1 && !rgb.startsWith('#')) {
        const parts = rgb.trim().split(/\s+/);
        if (parts.length >= 3) {
          const r = Math.round(parseFloat(parts[0]) * 255);
          const g = Math.round(parseFloat(parts[1]) * 255);
          const b = Math.round(parseFloat(parts[2]) * 255);
          rgb = `${r},${g},${b}`;
        }
      } else if (rgb.startsWith('#')) {
        const r = parseInt(rgb.slice(1, 3), 16);
        const g = parseInt(rgb.slice(3, 5), 16);
        const b = parseInt(rgb.slice(5, 7), 16);
        rgb = `${r},${g},${b}`;
      }
      _config.accentColor = rgb;
      document.documentElement.style.setProperty('--accent', `rgba(${rgb}, 1)`);
      document.documentElement.style.setProperty('--accent-glow', `rgba(${rgb}, 0.15)`);
    }
    // 自动滚动 (COM bridge may pass 0/1)
    if (props.autoScroll !== undefined) {
      _config.autoScroll = typeof props.autoScroll === 'boolean' ? props.autoScroll : !!props.autoScroll;
    }
    // 滚动速度
    {
      const v = _num(props.scrollSpeed);
      if (v !== null) {
        _config.scrollSpeed = v;
      }
    }
  }

  /**
   * 绑定交互事件
   */
  function bindEvents() {
    // 刷新按钮
    document.getElementById('refreshBtn').addEventListener('click', async () => {
      await refresh();
      Scheduler.markRefresh();
    });

    // 鼠标滚轮 - 新闻卡片垂直滚动
    const cardsContainer = document.getElementById('cardsContainer');
    window.addEventListener('wheel', (e) => {
      const viewport = document.getElementById('cardsViewport');
      if (!viewport || !cardsContainer) return;
      const rect = viewport.getBoundingClientRect();
      const inViewport = e.clientX >= rect.left && e.clientX <= rect.right &&
                         e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inViewport) return;
      cardsContainer.scrollTop += e.deltaY * (_config.autoScroll ? _config.scrollSpeed : 1);
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false });

    // 自动滚动
    let autoScrollAnimationId = null;
    function startAutoScroll() {
      if (autoScrollAnimationId) return;
      function animate() {
        if (_config.autoScroll && cardsContainer) {
          cardsContainer.scrollTop += _config.scrollSpeed * 0.5;
          const maxScroll = cardsContainer.scrollHeight - cardsContainer.clientHeight;
          if (cardsContainer.scrollTop >= maxScroll) {
            cardsContainer.scrollTop = 0;
          }
        }
        autoScrollAnimationId = requestAnimationFrame(animate);
      }
      autoScrollAnimationId = requestAnimationFrame(animate);
    }
    startAutoScroll();

    // 分类标签横向滚动切换
    const categoriesScroll = document.getElementById('categoriesScroll');
    const categoriesIndicator = document.getElementById('categoriesIndicator');
    let isDragging = false;
    let startX = 0;
    let scrollLeft = 0;

    if (categoriesScroll) {
      // 更新指示器位置
      function updateIndicator() {
        const activeBtn = categoriesScroll.querySelector('.cat-btn.active');
        if (activeBtn && categoriesIndicator) {
          categoriesIndicator.style.width = activeBtn.offsetWidth + 'px';
          categoriesIndicator.style.transform = `translateX(${activeBtn.offsetLeft - categoriesScroll.scrollLeft}px)`;
        }
      }

      categoriesScroll.addEventListener('scroll', updateIndicator);
      categoriesScroll.addEventListener('click', updateIndicator);
      window.addEventListener('resize', updateIndicator);
      setTimeout(updateIndicator, 100);

      // 长按拖动滚动
      categoriesScroll.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('cat-btn')) return;
        isDragging = true;
        startX = e.pageX - categoriesScroll.offsetLeft;
        scrollLeft = categoriesScroll.scrollLeft;
        categoriesScroll.style.cursor = 'grabbing';
      });

      categoriesScroll.addEventListener('mouseleave', () => {
        isDragging = false;
        categoriesScroll.style.cursor = '';
      });

      categoriesScroll.addEventListener('mouseup', () => {
        isDragging = false;
        categoriesScroll.style.cursor = '';
      });

      categoriesScroll.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        const x = e.pageX - categoriesScroll.offsetLeft;
        const walk = (x - (startX - scrollLeft)) * 1.5;
        categoriesScroll.scrollLeft = scrollLeft - walk;
      });

      // 点击切换分类
      categoriesScroll.querySelectorAll('.cat-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (isDragging) return;
          const category = btn.dataset.category;
          document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          _currentCategory = category;
          updateIndicator();

          if (category === 'daily') {
            _viewMode = 'daily';
            await loadDaily();
            return;
          }

          _viewMode = 'items';
          await refresh();
        });
      });
    }
  }

  /**
   * 刷新数据
   */
  async function refresh() {
    if (_isLoading) return;
    _isLoading = true;

    Renderer.showLoading();
    Renderer.setStatus('正在获取 AI 资讯...');

    try {
      if (_currentCategory === 'daily') {
        await loadDaily();
      } else {
        await loadItems();
      }
    } catch (err) {
      console.error('刷新失败:', err);
      Renderer.renderError(err.message || '网络错误');
      Renderer.setStatus('加载失败');
    } finally {
      _isLoading = false;
    }
  }

  async function loadItems() {
    const data = await AIHotAPI.getItems({
      mode: 'selected',
      category: _currentCategory === 'selected' ? undefined : _currentCategory,
      take: _config.maxItems
    });

    if (data && data.items) {
      Renderer.renderItems(data.items, 'selected');
      // 卡片渲染完成后，应用当前配置（透明度等）
      applyProps({ cardOpacity: _config.cardOpacity });
    } else {
      Renderer.renderEmpty();
    }
  }

  async function loadDaily() {
    const data = await AIHotAPI.getDaily();
    if (data) {
      Renderer.renderDaily(data);
      // 卡片渲染完成后，应用当前配置（透明度等）
      applyProps({ cardOpacity: _config.cardOpacity });
    } else {
      Renderer.renderEmpty();
    }
  }

  function getState() {
    return { viewMode: _viewMode, category: _currentCategory, config: { ..._config } };
  }

  // ========================
  // Wallpaper Engine 集成
  // ========================
  // ★ 已移至文件顶部（修复1），使用全局 var 声明确保早期可见性
  // 此处保留向后兼容引用

  // ========================
  // Lively Wallpaper 集成
  // ========================

  // 策略：轮询检测 COM 对象的出现，然后打补丁
  // 同时兼容 livelyPropertyListener 命名
  (function setupLively() {
    var _patched = false;
    var _attempts = 0;
    var MAX_ATTEMPTS = 200; // 20 秒 @ 100ms 间隔

    function _tryPatch() {
      if (_patched) return;
      var listener = window.livelyPropertyListener;
      if (!listener || typeof listener !== 'object') return;

      try {
        console.log('[App] Found Lively listener, keys:', Object.keys(listener));

        var _origUser = listener.applyUserProperties;

        listener.applyUserProperties = function(props) {
          console.log('[App] Lively applyUserProperties:', JSON.stringify(props));
          try { applyProps(props); } catch(e) { console.error('[App] applyProps error:', e); }
          if (typeof _origUser === 'function') { try { _origUser(props); } catch(e) {} }
        };

        _patched = true;
        console.log('[App] Lively listener patched successfully');
      } catch(e) {
        console.warn('[App] Cannot patch livelyPropertyListener:', e.message || e);
        _patched = true; // 标记已尝试，不再重试
      }
    }

    // 立即尝试
    _tryPatch();

    // 轮询（CEF 可能在脚本执行后才注入 COM 对象）
    var _pollTimer = setInterval(function() {
      _attempts++;
      _tryPatch();

      if (_patched || _attempts >= MAX_ATTEMPTS) {
        clearInterval(_pollTimer);
        if (_attempts >= MAX_ATTEMPTS) {
          console.warn('[App] Lively listener polling timed out');
        }
      }
    }, 100);
  })();

  // ========================
  // 启动
  // ========================

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { init, refresh, getState, applyProps };
})();
