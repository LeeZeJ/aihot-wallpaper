# Wallpaper Engine 滑块控件无响应问题分析

## 问题描述

在 Wallpaper Engine 项目中，当用户拖动"字体大小"、"内容宽度"、"卡片透明度"等滑块控件时，壁纸界面未产生预期变化。预览模式下部分功能正常，但实际运行时完全不响应。

---

## 根因分析

### 问题 1（关键）：`wallpaperPropertyListener` 定义时机不当

**官方文档要求：**
> *"Always make sure to initialize `window.wallpaperPropertyListener` as a global object **outside of any events**, otherwise it might miss some important property update events when the wallpaper is loaded."*

**原始代码：**
```javascript
const App = (() => {
  // ... 大量模块代码（数百行）...
  
  // ❌ wallpaperPropertyListener 定义在 IIFE 内部
  window.wallpaperPropertyListener = {
    applyUserProperties: function(properties) { ... }
  };
})();
```

**问题：**
- `wallpaperPropertyListener` 在 `App` IIFE 执行过程中才被赋值到 `window` 上
- WE 在加载壁纸时会尽早调用 `applyUserProperties` 推送所有初始属性值
- 如果 WE 在脚本解析完成前就尝试调用监听器，`window.wallpaperPropertyListener` 尚未定义，调用会被跳过
- IIFE 内部包含 `init()` 的异步执行（含 `await refresh()`），进一步增加了时序不确定性

**修复：** 使用 `var` 声明（变量提升）在文件最顶部定义全局监听器：
```javascript
var wallpaperPropertyListener = {
  applyUserProperties: function(properties) {
    if (typeof App !== 'undefined' && App.applyProps) {
      App.applyProps(props);
    } else {
      window.__pendingWEProps = props; // 缓存待应用
    }
  }
};
```

---

### 问题 2（关键）：`init()` 末尾用默认值覆盖 WE 属性

**原始代码：**
```javascript
async function init() {
  Renderer.init();
  Particles.init();
  bindEvents();
  Scheduler.init(refresh, _config.refreshInterval * 60 * 1000);
  await refresh();   // ← 异步操作，耗时不确定
  Scheduler.start();
  
  // ❌ 用 _config 默认值重新覆盖了 WE 可能已设置的值
  applyProps({ 
    contentWidth: _config.contentWidth,   // 720（默认值）
    fontSize: _config.fontSize,           // 50（默认值）
    cardOpacity: _config.cardOpacity,     // 0.85（默认值）
    // ...
  });
}
```

**问题：**
- `init()` 末尾的 `applyProps` 调用使用 `_config` 的当前值
- 如果 WE 在 `await refresh()` 期间推送了属性值（如 `fontSize: 30`），`_config.fontSize` 已被更新为 30，此时重新应用不会出错
- 但如果时序不同——WE 在 `init()` 完成后才推送属性，而 `applyProps` 已经用默认值覆盖了一次——会导致短暂的闪烁
- 更严重的是，这个调用只包含了 5 个属性，遗漏了 `refreshInterval`、`maxItems`、`autoScroll`、`scrollSpeed`

**修复：**
1. 在 `init()` 开头优先应用缓存的 WE 属性值
2. 末尾的 `applyProps` 调用补全所有属性
3. `App.applyProps` 暴露为公共接口，供全局监听器调用

---

### 问题 3（关键）：分数类型滑块缺少 `fraction` 字段

**官方文档说明：**
> *"Additionally, you may enable the **Fraction** option which will allow users to pick fractional numbers."*

**原始 project.json：**
```json
"cardOpacity": {
  "type": "slider",
  "value": 0.85,
  "min": 0.3,
  "max": 1.0,
  "step": 0.05
  // ❌ 缺少 "fraction": true
}
```

**问题：**
- WE 可能将没有 `fraction` 字段的滑块视为整数滑块
- `cardOpacity`（0.3~1.0 范围）在整数模式下只能取 0 或 1，完全无法正常使用
- `scrollSpeed`（0.2~3.0 范围）在整数模式下只能取 0、1、2、3

**修复：** 在 `project.json` 中为所有小数步长的滑块添加 `"fraction": true`

---

### 问题 4（次要）：`contentWidth` 同时设置 CSS 变量和内联样式

**原始代码：**
```javascript
document.documentElement.style.setProperty('--content-width', v + 'px');
document.querySelectorAll('.content').forEach(el => {
  el.style.maxWidth = v + 'px';  // ❌ 冗余的内联样式
});
```

**问题：**
- 内联样式（`style.maxWidth`）的优先级高于 CSS 变量（`var(--content-width)`）
- 后续通过 CSS 变量修改值时，内联样式会覆盖 CSS 变量的效果
- `querySelectorAll` 只对当前存在的元素生效，新渲染的元素不受影响

**修复：** 移除冗余的内联样式设置，仅使用 CSS 变量

---

### 问题 5（次要）：`JSON.stringify` 在 `try/catch` 外可能中断回调

**原始代码：**
```javascript
window.wallpaperPropertyListener = {
  applyUserProperties: function(properties) {
    console.log('[App] WE applyUserProperties:', JSON.stringify(properties)); // ❌ 可能抛出异常
    // ... 后续属性应用逻辑 ...
  }
};
```

**问题：** 如果 `properties` 包含不可序列化的值，`JSON.stringify` 抛出异常会导致整个 `applyUserProperties` 函数中断，属性不会被应用。

**修复：** 将 `JSON.stringify` 包裹在独立的 `try/catch` 中

---

### 问题 6（次要）：滚轮事件绑定在 `document` 上在 WE 中不生效

**原始代码：**
```javascript
viewport.addEventListener('wheel', (e) => { ... });
```

**问题：**
- WE 的 CEF 环境中，`overflow: hidden` 的容器可能不接收 `wheel` 事件
- 事件绑定在 `viewport` 元素上，但 WE 可能拦截了该事件

**修复：** 改为 `window.addEventListener('wheel', ...)`，并添加 `e.stopPropagation()`

---

### 问题 7（次要）：分类切换时卡片容器高度塌陷

**原始代码：**
```javascript
function showLoading() {
  els.loading.style.display = 'flex';
  els.container.innerHTML = '';  // ← 清空所有卡片，高度瞬间为0
  els.container.appendChild(els.loading);
}
```

**问题：** `innerHTML = ''` 清空了所有卡片，容器高度瞬间塌陷为0，导致布局抖动和宽度闪烁。

**修复：** 在清空前记录当前 `scrollHeight` 并设为 `minHeight`，渲染完成后清除

---

## 修复清单

| # | 问题 | 严重度 | 修复方式 |
|---|------|--------|----------|
| 1 | `wallpaperPropertyListener` 在 IIFE 内定义 | 🔴 关键 | 使用 `var` 提前定义在文件顶部 |
| 2 | `init()` 末尾默认值覆盖 | 🔴 关键 | 优先应用缓存属性 + 补全所有属性 |
| 3 | 分数滑块缺少 `fraction` 字段 | 🔴 关键 | 在 project.json 中添加 `"fraction": true` |
| 4 | CSS 变量与内联样式冲突 | 🟡 次要 | 移除冗余内联样式 |
| 5 | `JSON.stringify` 异常未捕获 | 🟡 次要 | 包裹在 `try/catch` 中 |
| 6 | 滚轮事件在 WE 中不生效 | 🟡 次要 | 改为 `window.addEventListener` |
| 7 | 分类切换时容器高度塌陷 | 🟡 次要 | 设置临时 `minHeight` |

---

## 参考文档

- [Wallpaper Engine Web Wallpaper Guide](https://docs.wallpaperengine.io/en/web/overview.html)
- [User Properties](https://docs.wallpaperengine.io/en/web/customization/properties.html)
- [wallpaperPropertyListener API](https://docs.wallpaperengine.io/en/web/api/propertylistener.html)
