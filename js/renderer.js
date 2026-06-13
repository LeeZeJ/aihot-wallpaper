/**
 * 卡片渲染模块
 * 负责将 API 数据渲染为新闻卡片，管理 DOM 操作
 */

const Renderer = (() => {
  'use strict';

  // DOM 引用
  let els = {};

  /** 当前渲染的视图模式 */
  let _currentMode = 'selected';

  /**
   * 初始化渲染器
   */
  function init() {
    els = {
      container: document.getElementById('cardsContainer'),
      viewport: document.getElementById('cardsViewport'),
      loading: document.getElementById('loading'),
      statusText: document.getElementById('statusText'),
      itemCount: document.getElementById('itemCount'),
      detailOverlay: document.getElementById('detailOverlay'),
      detailCard: document.getElementById('detailCard'),
      detailClose: document.getElementById('detailClose'),
      detailCategory: document.getElementById('detailCategory'),
      detailTitle: document.getElementById('detailTitle'),
      detailTitleEn: document.getElementById('detailTitleEn'),
      detailSource: document.getElementById('detailSource'),
      detailTime: document.getElementById('detailTime'),
      detailSummary: document.getElementById('detailSummary'),
      detailLink: document.getElementById('detailLink')
    };

    // 详情弹窗关闭事件
    els.detailClose.addEventListener('click', closeDetail);
    els.detailOverlay.addEventListener('click', (e) => {
      if (e.target === els.detailOverlay) closeDetail();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDetail();
    });
  }

  /**
   * 显示加载状态
   */
  function showLoading() {
    els.container.style.minHeight = els.container.scrollHeight + 'px';
    els.container.innerHTML = '';
    els.container.appendChild(els.loading);
  }

  /**
   * 隐藏加载状态
   */
  function hideLoading() {
    els.loading.style.display = 'none';
    els.container.style.minHeight = '';
  }

  /**
   * 渲染新闻卡片列表（items 模式）
   * @param {Array} items - 新闻条目数组
   * @param {string} mode - 当前模式 (selected/all)
   */
  function renderItems(items, mode) {
    _currentMode = mode || 'selected';
    hideLoading();

    if (!items || items.length === 0) {
      renderEmpty();
      return;
    }

    // 使用 DocumentFragment 批量构建
    const fragment = document.createDocumentFragment();

    items.forEach((item, index) => {
      const card = createItemCard(item, index);
      fragment.appendChild(card);
    });

    // 清空并追加
    els.container.innerHTML = '';
    els.container.appendChild(fragment);

    // 更新计数
    els.itemCount.textContent = `${items.length} 条资讯`;
    els.statusText.textContent = `已更新 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
  }

  /**
   * 创建单条新闻卡片（items 模式）
   */
  function createItemCard(item, index) {
    const card = document.createElement('div');
    card.className = 'news-card';
    card.style.animationDelay = `${index * 0.04}s`;

    const category = item.category || null;
    const categoryLabel = AIHotAPI.getCategoryLabel(category);
    const timeStr = AIHotAPI.formatRelativeTime(item.publishedAt);

    // 分类标签
    const catEl = document.createElement('div');
    catEl.className = `card-category ${category || 'uncategorized'}`;
    catEl.textContent = categoryLabel;

    // 标题
    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = item.title;

    // 摘要
    const summaryEl = document.createElement('div');
    summaryEl.className = 'card-summary';
    summaryEl.textContent = item.summary || '暂无摘要';

    // 元信息
    const metaEl = document.createElement('div');
    metaEl.className = 'card-meta';

    const sourceEl = document.createElement('span');
    sourceEl.className = 'card-source';
    sourceEl.textContent = item.source || '未知来源';

    const timeEl = document.createElement('span');
    timeEl.className = 'card-time';
    timeEl.textContent = timeStr;

    metaEl.appendChild(sourceEl);
    metaEl.appendChild(timeEl);

    // 悬停展开内容
    const hoverContent = document.createElement('div');
    hoverContent.className = 'card-hover-content';

    // 组装
    card.appendChild(catEl);
    card.appendChild(titleEl);
    card.appendChild(summaryEl);
    card.appendChild(metaEl);
    card.appendChild(hoverContent);

    // 点击事件 - 打开详情弹窗
    card.addEventListener('click', () => {
      showDetail(item);
    });

    // 存储数据供详情使用
    card._data = item;

    return card;
  }

  /**
   * 渲染日报视图
   * @param {Object} daily - 日报数据
   */
  function renderDaily(daily) {
    hideLoading();
    els.container.innerHTML = '';

    if (!daily || !daily.sections) {
      renderEmpty();
      return;
    }

    const fragment = document.createDocumentFragment();

    // 头条
    if (daily.lead) {
      const leadCard = document.createElement('div');
      leadCard.className = 'news-card daily-lead';
      leadCard.style.borderLeft = '3px solid #ff6b35';

      const leadTitle = document.createElement('div');
      leadTitle.className = 'card-title';
      leadTitle.style.fontSize = `calc(14px * var(--font-scale, 1))`;
      leadTitle.textContent = daily.lead.title;

      const leadSummary = document.createElement('div');
      leadSummary.className = 'card-summary';
      leadSummary.textContent = daily.lead.leadParagraph || '';

      leadCard.appendChild(leadTitle);
      leadCard.appendChild(leadSummary);
      fragment.appendChild(leadCard);
    }

    // 各板块
    daily.sections.forEach((section) => {
      if (!section.items || section.items.length === 0) return;

      // 板块标题
      const sectionHeader = document.createElement('div');
      sectionHeader.className = 'section-header';
      sectionHeader.textContent = section.label;
      fragment.appendChild(sectionHeader);

      section.items.forEach((item, idx) => {
        const card = createDailyCard(item, section.label, idx);
        fragment.appendChild(card);
      });
    });

    // 快讯
    if (daily.flashes && daily.flashes.length > 0) {
      const flashHeader = document.createElement('div');
      flashHeader.className = 'section-header flash-header';
      flashHeader.textContent = '⚡ 快讯';
      fragment.appendChild(flashHeader);

      daily.flashes.forEach((flash, idx) => {
        const card = createFlashCard(flash, idx);
        fragment.appendChild(card);
      });
    }

    els.container.appendChild(fragment);

    // 更新状态
    const totalItems = daily.sections.reduce((sum, s) => sum + (s.items?.length || 0), 0) + (daily.flashes?.length || 0);
    els.itemCount.textContent = `日报 · ${daily.date} · ${totalItems} 条`;
    els.statusText.textContent = `已更新 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
  }

  /**
   * 创建日报卡片
   */
  function createDailyCard(item, sectionLabel, index) {
    const card = document.createElement('div');
    card.className = 'news-card daily-card';
    card.style.animationDelay = `${index * 0.04}s`;

    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = item.title;

    const summaryEl = document.createElement('div');
    summaryEl.className = 'card-summary';
    summaryEl.textContent = item.summary || '';

    const metaEl = document.createElement('div');
    metaEl.className = 'card-meta';

    const sourceEl = document.createElement('span');
    sourceEl.className = 'card-source';
    sourceEl.textContent = item.sourceName || '';

    metaEl.appendChild(sourceEl);

    card.appendChild(titleEl);
    card.appendChild(summaryEl);
    card.appendChild(metaEl);

    if (item.sourceUrl) {
      card.addEventListener('click', () => {
        window.open(item.sourceUrl, '_blank');
      });
    }

    return card;
  }

  /**
   * 创建快讯卡片
   */
  function createFlashCard(flash, index) {
    const card = document.createElement('div');
    card.className = 'news-card flash-card';
    card.style.animationDelay = `${index * 0.03}s`;
    card.style.borderLeft = '3px solid rgba(255, 107, 53, 0.5)';

    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.style.fontSize = `calc(12px * var(--font-scale, 1))`;
    titleEl.textContent = `⚡ ${flash.title}`;

    const metaEl = document.createElement('div');
    metaEl.className = 'card-meta';

    const sourceEl = document.createElement('span');
    sourceEl.className = 'card-source';
    sourceEl.textContent = flash.sourceName || '';

    const timeEl = document.createElement('span');
    timeEl.className = 'card-time';
    timeEl.textContent = AIHotAPI.formatRelativeTime(flash.publishedAt);

    metaEl.appendChild(sourceEl);
    metaEl.appendChild(timeEl);

    card.appendChild(titleEl);
    card.appendChild(metaEl);

    if (flash.sourceUrl) {
      card.addEventListener('click', () => {
        window.open(flash.sourceUrl, '_blank');
      });
    }

    return card;
  }

  /**
   * 渲染空状态
   */
  function renderEmpty() {
    els.container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <span>暂无资讯</span>
      </div>
    `;
    els.itemCount.textContent = '0 条';
  }

  /**
   * 渲染错误状态
   * @param {string} message - 错误信息
   */
  function renderError(message) {
    els.container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <span>${message || '加载失败，请稍后重试'}</span>
      </div>
    `;
    els.statusText.textContent = '加载失败';
  }

  /**
   * 显示详情弹窗
   * @param {Object} item - 新闻条目数据
   */
  function showDetail(item) {
    if (!item) return;

    const categoryLabel = AIHotAPI.getCategoryLabel(item.category);
    const timeStr = AIHotAPI.formatFullTime(item.publishedAt);

    els.detailCategory.textContent = categoryLabel;
    els.detailCategory.className = `detail-category card-category ${item.category || 'uncategorized'}`;
    els.detailTitle.textContent = item.title;
    els.detailTitleEn.textContent = item.title_en || '';
    els.detailSource.textContent = `来源: ${item.source || '未知'}`;
    els.detailTime.textContent = timeStr;
    els.detailSummary.textContent = item.summary || '暂无详细摘要';

    if (item.url) {
      els.detailLink.href = item.url;
      els.detailLink.style.display = 'inline-block';
      els.detailLink.target = '_blank';
      els.detailLink.rel = 'noopener';
      els.detailLink.onclick = function(e) {
        e.preventDefault();
        var url = item.url;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(url).then(function() {
            showCopyToast();
          }).catch(function() {
            fallbackCopy(url);
          });
        } else {
          fallbackCopy(url);
        }
      };
    } else {
      els.detailLink.style.display = 'none';
    }

    els.detailOverlay.classList.add('active');
  }

  /**
   * 关闭详情弹窗
   */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); } catch(e) {}
    document.body.removeChild(ta);
    showCopyToast();
  }

  function showCopyToast() {
    var existing = document.getElementById('copyToast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.id = 'copyToast';
    toast.className = 'copy-toast';
    toast.textContent = '✓ 链接已复制';
    document.body.appendChild(toast);
    requestAnimationFrame(function() {
      toast.classList.add('show');
    });
    setTimeout(function() {
      toast.classList.remove('show');
      setTimeout(function() { toast.remove(); }, 300);
    }, 2000);
  }

  function closeDetail() {
    els.detailOverlay.classList.remove('active');
  }

  /**
   * 更新状态文本
   * @param {string} text
   */
  function setStatus(text) {
    els.statusText.textContent = text;
  }

  /**
   * 滚动到顶部
   */
  function scrollToTop() {
    els.container.scrollTop = 0;
  }

  return {
    init,
    showLoading,
    hideLoading,
    renderItems,
    renderDaily,
    renderEmpty,
    renderError,
    showDetail,
    closeDetail,
    setStatus,
    scrollToTop
  };
})();
