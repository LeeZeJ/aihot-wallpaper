# AIHot 动态壁纸设计方案

## 目标
创建一个 Windows 动态壁纸，定时连接 AIHot (aihot.virxact.com) 获取 AI 新闻，在壁纸上实时展示，并支持简单交互。

## 核心架构
- **壁纸引擎**: Lively Wallpaper（开源免费，支持 HTML/JS 壁纸）
- **前端**: HTML + CSS + Vanilla JS（轻量，适合壁纸常驻场景）
- **数据源**: AIHot 公开 REST API（匿名免费，600req/min）

## API 对接
| 用途 | 端点 | 参数 |
|------|------|------|
| 精选条目（主数据） | GET /api/public/items?mode=selected&take=30 | since/category/q |
| 今日日报 | GET /api/public/daily | 无 |
| 分类筛选 | GET /api/public/items?mode=selected&category=ai-models | ai-models/ai-products/industry/paper/tip |

**关键**: 所有 API 请求必须带浏览器 User-Agent header，否则 403。

## UI 设计
- 深色半透明毛玻璃背景，不遮挡桌面图标
- 顶部：AIHot 品牌 + 实时时钟
- 分类标签栏：模型发布/产品更新/行业动态/论文研究/技巧观点
- 新闻卡片流：标题+摘要+来源+时间，自动滚动
- 底部状态栏：刷新时间 + 手动刷新按钮

## 交互设计
| 交互 | 实现 |
|------|------|
| 鼠标悬停 | 卡片展开完整摘要 |
| 点击卡片 | 浏览器打开原文链接 |
| 分类切换 | 顶部标签点击切换 category |
| 手动刷新 | 底部刷新按钮 |
| 滚轮滚动 | 卡片列表上下翻页 |
| 双击切换 | 精选/日报视图切换 |

## 定时刷新
- 每 30 分钟自动刷新（setInterval）
- 壁纸不可见时暂停动画和请求，节省资源

## 项目结构
```
aihot-wallpaper/
├── wallpaper.json    # Lively 配置
├── index.html        # 入口
├── css/              # 样式
├── js/
│   ├── api.js        # AIHot API 封装
│   ├── renderer.js   # 卡片渲染
│   └── scheduler.js  # 定时刷新
└── assets/           # 静态资源
```

## 开发步骤
1. HTML 浏览器原型 → 2. Lively 适配 → 3. 性能优化 → 4. 交互打磨 → 5. 视觉润色

## 注意事项
- API 必须带 User-Agent，裸 curl UA 会被 403
- 限流 600req/min，30min 一次完全够用
- 壁纸内存控制在 100MB 以内
- Lively wallpaper.json 需配置 `"mouseEvents": true`
- 新闻区域避开桌面图标密集区（建议右侧/底部）
