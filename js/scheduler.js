/**
 * 定时刷新调度模块
 * 管理自动刷新、可见性检测、时钟更新
 */

const Scheduler = (() => {
  'use strict';

  /** 默认刷新间隔（毫秒） */
  const DEFAULT_INTERVAL = 30 * 60 * 1000; // 30 分钟

  let _interval = DEFAULT_INTERVAL;
  let _timerId = null;
  let _clockTimerId = null;
  let _isRunning = false;
  let _isVisible = true;
  let _lastRefresh = null;
  let _refreshCallback = null;

  /**
   * 初始化调度器
   * @param {Function} refreshCallback - 刷新回调函数
   * @param {number} intervalMs - 刷新间隔（毫秒）
   */
  function init(refreshCallback, intervalMs) {
    _refreshCallback = refreshCallback;
    if (intervalMs) _interval = intervalMs;

    // 监听页面可见性变化
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        _isVisible = false;
        onHidden();
      } else {
        _isVisible = true;
        onVisible();
      }
    });

    // Lively Wallpaper 属性监听
    // app.js 通过 Setter Trap 处理 applyGeneralProperties 回调
    // Scheduler 只需暴露 setPaused 方法供 app.js 调用

    // 启动时钟
    startClock();
  }

  /**
   * 壁纸不可见时暂停
   */
  function onHidden() {
    stopRefresh();
  }

  /**
   * 壁纸恢复可见时恢复
   */
  function onVisible() {
    if (_isRunning) {
      startRefresh();
      // 如果距离上次刷新超过间隔的一半，立即刷新
      if (_lastRefresh && (Date.now() - _lastRefresh > _interval / 2)) {
        _refreshCallback && _refreshCallback();
      }
    }
  }

  /**
   * 启动定时刷新
   */
  function startRefresh() {
    stopRefresh();
    _timerId = setInterval(() => {
      _refreshCallback && _refreshCallback();
    }, _interval);
  }

  /**
   * 停止定时刷新
   */
  function stopRefresh() {
    if (_timerId) {
      clearInterval(_timerId);
      _timerId = null;
    }
  }

  /**
   * 启动调度（开始自动刷新）
   */
  function start() {
    if (_isRunning) return;
    _isRunning = true;
    _lastRefresh = Date.now();
    startRefresh();
  }

  /**
   * 停止调度
   */
  function stop() {
    _isRunning = false;
    stopRefresh();
  }

  /**
   * 记录手动刷新时间
   */
  function markRefresh() {
    _lastRefresh = Date.now();
  }

  /**
   * 启动时钟更新
   */
  function startClock() {
    if (_clockTimerId) return;
    updateClock();
    _clockTimerId = setInterval(updateClock, 1000);
  }

  /**
   * 停止时钟更新
   */
  function stopClock() {
    if (_clockTimerId) {
      clearInterval(_clockTimerId);
      _clockTimerId = null;
    }
  }

  /**
   * 更新时钟显示
   */
  function updateClock() {
    const now = new Date();
    const clockEl = document.getElementById('clock');
    const dateEl = document.getElementById('date');

    if (clockEl) {
      clockEl.textContent = now.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
    }

    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
      });
    }
  }

  /**
   * 更新刷新间隔
   * @param {number} minutes - 间隔分钟数
   */
  function setInterval(minutes) {
    _interval = minutes * 60 * 1000;
    if (_isRunning) {
      startRefresh(); // 重启定时器
    }
  }

  /**
   * 获取当前状态
   */
  function getStatus() {
    return {
      isRunning: _isRunning,
      isVisible: _isVisible,
      interval: _interval,
      lastRefresh: _lastRefresh ? new Date(_lastRefresh).toLocaleTimeString() : '从未刷新'
    };
  }

  /**
   * 处理 Lively Wallpaper 的 paused 状态变更
   * @param {boolean} paused
   */
  function setPaused(paused) {
    if (paused) {
      _isVisible = false;
      onHidden();
    } else {
      _isVisible = true;
      onVisible();
    }
  }

  return {
    init,
    start,
    stop,
    markRefresh,
    setInterval,
    setPaused,
    getStatus,
    updateClock
  };
})();
