# AIHot Wallpaper

AIHot Wallpaper 是一个桌面动态壁纸项目，用 HTML、CSS 和原生 JavaScript 实时展示 AIHot 的 AI 行业资讯。项目可用于 Lively Wallpaper，也可导入 Wallpaper Engine。

## 功能

- 实时获取 AIHot 公开 API 的精选资讯
- 支持精选、模型、产品、行业、论文、观点和日报分类
- 新闻卡片自动滚动，支持鼠标滚轮和点击查看详情
- 粒子背景、半透明卡片和可配置主题色
- 支持刷新间隔、内容宽度、字体大小、卡片透明度等壁纸参数
- 浏览器本地预览时会使用内置模拟数据，便于离线调试

## 快速开始

### Wallpaper Engine

1. 打开 Wallpaper Engine
2. 选择从本地文件添加壁纸
3. 选择本项目的 `index.html` 或整个项目目录
4. 通过 Wallpaper Engine 的属性面板调整配置

### Lively Wallpaper

1. 打开 Lively Wallpaper
2. 添加壁纸并选择本项目目录或 `index.html`
3. 在自定义设置中调整宽度、字体、刷新间隔、主题色等参数

### 本地预览

直接打开 `index.html` 即可预览。使用 `file://` 打开时，项目会自动使用模拟数据。

如需测试真实 API 请求，可以在项目目录启动一个静态服务器：

```bash
python -m http.server 8080
```

然后访问 `http://localhost:8080`。

## 项目结构

```text
.
├── index.html              # 壁纸入口页面
├── project.json            # Wallpaper Engine 配置
├── LivelyProperties.json   # Lively Wallpaper 配置
├── css/
│   ├── main.css            # 主布局和主题样式
│   ├── cards.css           # 新闻卡片样式
│   └── animations.css      # 动画样式
├── js/
│   ├── api.js              # AIHot API 封装和模拟数据
│   ├── app.js              # 应用入口和壁纸参数桥接
│   ├── renderer.js         # 新闻卡片和日报渲染
│   ├── scheduler.js        # 定时刷新
│   └── particles.js        # 背景粒子动画
└── docs/
    ├── design.md
    └── wallpaper-engine-slider.md
```

## 信息来源

本项目相关信息来源于博主「数字生命卡兹特」。

实时资讯数据来自 AIHot 公开接口：

- `GET https://aihot.virxact.com/api/public/items`
- `GET https://aihot.virxact.com/api/public/daily`

壁纸运行时需要网络连接才能获取真实资讯。

## 开发说明

项目不依赖构建工具，修改 HTML、CSS 或 JS 后刷新页面即可看到效果。为了兼容桌面壁纸环境，代码中同时处理了 Lively Wallpaper 和 Wallpaper Engine 的属性回调。

## 许可证

本项目基于 MIT License 开源，详见 [LICENSE](LICENSE)。
