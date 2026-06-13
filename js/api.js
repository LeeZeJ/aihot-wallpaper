/**
 * AIHot API 封装模块
 * 对接公开 REST API
 * 文档: https://aihot.virxact.com/agent
 *
 * 兼容模式：
 * - Lively Wallpaper / Wallpaper Engine 中正常使用真实 API
 * - 浏览器 file:// 协议下自动使用模拟数据（预览用）
 */

const AIHotAPI = (() => {
  'use strict';

  const BASE = 'https://aihot.virxact.com/api/public';
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 AIHotWallpaper/1.0';

  /** 分类映射 */
  const CATEGORIES = {
    'ai-models': '模型发布',
    'ai-products': '产品更新',
    'industry': '行业动态',
    'paper': '论文研究',
    'tip': '技巧观点'
  };

  /** 是否使用模拟数据
   *  仅在浏览器 file:// 协议预览时启用（非 Lively/Wallpaper Engine 环境）
   *  壁纸引擎无论 file:// 还是其他协议都使用真实 API
   */
  const _useMock = (location.protocol === 'file:') &&
                   !(window.wallpaperPropertyListener || window.wallpaper);

  /**
   * 通用 fetch 封装
   */
  async function _fetch(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: controller.signal
      });

      if (res.status === 403) {
        console.error('[AIHotAPI] 403 错误 - 请求被拒绝，User-Agent:', UA);
        throw new Error('API 403: 请求被拒绝，请检查 User-Agent');
      }
      if (res.status === 429) {
        console.error('[AIHotAPI] 429 错误 - 请求过于频繁');
        throw new Error('API 429: 请求过于频繁，请稍后重试');
      }
      if (res.status === 400) {
        const body = await res.json().catch(() => ({}));
        throw new Error(`API 400: ${body.error || '参数错误'}`);
      }
      if (res.status === 404) throw new Error('API 404: 请求的资源不存在');
      if (!res.ok) throw new Error(`API ${res.status}: 请求失败`);

      return await res.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * 获取精选/全部 AI 动态
   */
  async function getItems(opts = {}) {
    if (_useMock) {
      console.log('[AIHotAPI] file:// 协议，使用模拟数据');
      return _mockItems(opts);
    }

    const params = new URLSearchParams();
    params.set('mode', opts.mode || 'selected');
    params.set('take', String(opts.take || 30));
    if (opts.category) params.set('category', opts.category);
    if (opts.since) params.set('since', opts.since);
    if (opts.cursor) params.set('cursor', opts.cursor);
    if (opts.q) params.set('q', opts.q);

    return await _fetch(`${BASE}/items?${params.toString()}`);
  }

  /**
   * 获取最新日报
   */
  async function getDaily() {
    if (_useMock) {
      console.log('[AIHotAPI] file:// 协议，使用模拟日报数据');
      return _mockDaily();
    }
    return await _fetch(`${BASE}/daily`);
  }

  /**
   * 获取指定日期日报
   */
  async function getDailyByDate(date) {
    if (_useMock) return _mockDaily();
    return await _fetch(`${BASE}/daily/${date}`);
  }

  /**
   * 获取日报归档列表
   */
  async function getDailies(take = 30) {
    if (_useMock) {
      return { count: 3, items: [
        { date: '2026-05-07', generatedAt: '2026-05-07T00:05:00.000Z', leadTitle: 'Anthropic 发 Opus 4.7 / OpenAI 开源 70B' },
        { date: '2026-05-06', generatedAt: '2026-05-06T00:05:00.000Z', leadTitle: 'Meta 发布 Llama 4 / xAI Grok 3' },
        { date: '2026-05-05', generatedAt: '2026-05-05T00:05:00.000Z', leadTitle: null }
      ]};
    }
    return await _fetch(`${BASE}/dailies?take=${take}`);
  }

  /**
   * ========== 模拟数据（浏览器预览用） ==========
   */

  function _mockItems(opts) {
    const allItems = [
      {
        id: 'mock001', title: 'Anthropic 发布 Claude Opus 4.7，1M 上下文窗口正式上线',
        title_en: 'Anthropic Releases Claude Opus 4.7 with 1M Context Window',
        url: 'https://www.anthropic.com/news/claude-opus-4-7',
        source: 'Anthropic Blog', publishedAt: '2026-05-07T15:30:00.000Z',
        summary: 'Anthropic 今日发布 Claude Opus 4.7，正式开放 1M token 上下文窗口给所有 Pro 和 Team 用户。新版本在 SWE-bench 上得分 79%，相较前代提升 6 个百分点。',
        category: 'ai-models'
      },
      {
        id: 'mock002', title: 'OpenAI 开源 GPT-OSS-70B，Apache 2.0 协议',
        title_en: null,
        url: 'https://openai.com/blog/gpt-oss',
        source: 'OpenAI Blog', publishedAt: '2026-05-07T12:15:00.000Z',
        summary: 'OpenAI 首次开源 70B 参数模型，权重通过 Hugging Face 提供。',
        category: 'ai-models'
      },
      {
        id: 'mock003', title: 'Google 发布 Gemini 3.5，原生多模态能力大幅提升',
        title_en: 'Google Launches Gemini 3.5 with Enhanced Multimodal Capabilities',
        url: 'https://blog.google/gemini-3-5',
        source: 'Google Blog', publishedAt: '2026-05-07T10:00:00.000Z',
        summary: 'Gemini 3.5 在视频理解和代码生成方面取得重大突破，支持实时视频流分析。',
        category: 'ai-models'
      },
      {
        id: 'mock004', title: 'Cursor 1.0 正式发布，AI 编程助手进入新时代',
        title_en: 'Cursor 1.0 Released',
        url: 'https://cursor.sh/blog/v1',
        source: 'Cursor Blog', publishedAt: '2026-05-07T08:00:00.000Z',
        summary: 'Cursor 1.0 版本带来全新的 AI 驱动开发体验，支持多文件编辑和智能重构。',
        category: 'ai-products'
      },
      {
        id: 'mock005', title: 'GitHub Copilot 推出 Agent 模式，可自主修复 Bug',
        title_en: null,
        url: 'https://github.blog/copilot-agent',
        source: 'GitHub Blog', publishedAt: '2026-05-06T18:00:00.000Z',
        summary: 'GitHub Copilot 新增 Agent 模式，能自动识别代码问题并生成修复方案。',
        category: 'ai-products'
      },
      {
        id: 'mock006', title: 'Meta 发布 Llama 4 开源模型，405B 参数创纪录',
        title_en: 'Meta Releases Llama 4: 405B Open Source Model',
        url: 'https://ai.meta.com/llama-4',
        source: 'Meta AI', publishedAt: '2026-05-06T14:00:00.000Z',
        summary: 'Meta 发布 Llama 4 系列，最大 405B 参数，在多项基准测试中超越 GPT-4。',
        category: 'ai-models'
      },
      {
        id: 'mock007', title: 'xAI Grok 3 正式上线 X Premium 订阅',
        url: 'https://x.ai/grok-3',
        source: 'xAI', publishedAt: '2026-05-06T09:30:00.000Z',
        summary: 'Grok 3 现已面向 X Premium+ 用户开放，支持实时数据分析和图像生成。',
        category: 'ai-products'
      },
      {
        id: 'mock008', title: 'AI 芯片初创公司融资 30 亿美元，挑战 NVIDIA 霸主地位',
        url: 'https://example.com/ai-chip-funding',
        source: 'TechCrunch', publishedAt: '2026-05-05T16:00:00.000Z',
        summary: '一家 AI 芯片初创公司在最新一轮融资中筹集 30 亿美元，用于开发新一代 AI 训练芯片。',
        category: 'industry'
      },
      {
        id: 'mock009', title: '欧盟通过首个全面 AI 监管法案，2027 年生效',
        url: 'https://example.com/eu-ai-act',
        source: 'Reuters', publishedAt: '2026-05-05T11:00:00.000Z',
        summary: '欧盟正式通过 AI Act，成为全球首个全面监管人工智能的法律框架。',
        category: 'industry'
      },
      {
        id: 'mock010', title: 'DeepMind 发布 AlphaFold 3，可预测所有分子结构',
        title_en: 'DeepMind AlphaFold 3 Predicts All Molecular Structures',
        url: 'https://deepmind.google/alphafold-3',
        source: 'DeepMind', publishedAt: '2026-05-04T20:00:00.000Z',
        summary: 'AlphaFold 3 将预测能力从蛋白质扩展到所有生物分子，对药物研发意义重大。',
        category: 'paper'
      },
      {
        id: 'mock011', title: '研究：思维链提示在数学推理中的局限性分析',
        url: 'https://example.com/chain-of-thought-limits',
        source: 'arXiv', publishedAt: '2026-05-04T15:00:00.000Z',
        summary: '最新研究揭示思维链提示在复杂数学推理中的根本性局限，提出改进方案。',
        category: 'paper'
      },
      {
        id: 'mock012', title: '如何用 AI Agent 自动化你的日常工作流',
        url: 'https://example.com/ai-agent-workflow',
        source: 'Medium', publishedAt: '2026-05-03T10:00:00.000Z',
        summary: '一篇实用的 AI Agent 使用指南，涵盖代码审查、文档生成、数据分析等场景。',
        category: 'tip'
      }
    ];

    // 按分类筛选
    let filtered = [...allItems];
    if (opts.category) {
      filtered = filtered.filter(item => item.category === opts.category);
    }

    return {
      count: filtered.length,
      hasNext: false,
      nextCursor: null,
      items: filtered.slice(0, opts.take || 30)
    };
  }

  function _mockDaily() {
    return {
      date: '2026-05-07',
      generatedAt: '2026-05-07T00:05:00.000Z',
      windowStart: '2026-05-06T00:00:00.000Z',
      windowEnd: '2026-05-07T00:00:00.000Z',
      lead: {
        title: 'Anthropic 发 Opus 4.7 / OpenAI 开源 70B / Google 推 Gemini 3.5',
        leadParagraph: '今日 AI 圈三大头部厂商集中发布。Anthropic 把 1M 上下文 GA 化，OpenAI 首次开源 70B 模型，Google Gemini 3.5 多模态能力大幅提升。'
      },
      sections: [
        {
          label: '模型发布/更新',
          items: [
            { title: 'Anthropic 发布 Claude Opus 4.7', summary: '正式开放 1M token 上下文窗口给所有 Pro 和 Team 用户。', sourceUrl: 'https://www.anthropic.com/news/claude-opus-4-7', sourceName: 'Anthropic Blog' },
            { title: 'OpenAI 开源 GPT-OSS-70B', summary: 'Apache 2.0 协议，权重通过 Hugging Face 提供。', sourceUrl: 'https://openai.com/blog/gpt-oss', sourceName: 'OpenAI Blog' },
            { title: 'Google 发布 Gemini 3.5', summary: '原生多模态，支持实时视频流分析。', sourceUrl: 'https://blog.google/gemini-3-5', sourceName: 'Google Blog' }
          ]
        },
        {
          label: '产品发布/更新',
          items: [
            { title: 'Cursor 1.0 正式发布', summary: 'AI 驱动开发体验全面升级。', sourceUrl: 'https://cursor.sh/blog/v1', sourceName: 'Cursor Blog' },
            { title: 'GitHub Copilot Agent 模式', summary: '可自主识别并修复代码 Bug。', sourceUrl: 'https://github.blog/copilot-agent', sourceName: 'GitHub Blog' }
          ]
        },
        {
          label: '行业动态',
          items: [
            { title: 'AI 芯片初创融资 30 亿美元', summary: '挑战 NVIDIA 霸主地位。', sourceUrl: 'https://example.com/ai-chip', sourceName: 'TechCrunch' }
          ]
        },
        {
          label: '论文研究',
          items: [
            { title: 'DeepMind AlphaFold 3', summary: '可预测所有分子结构。', sourceUrl: 'https://deepmind.google/alphafold-3', sourceName: 'DeepMind' }
          ]
        },
        {
          label: '技巧与观点',
          items: [
            { title: 'AI Agent 自动化工作流指南', summary: '涵盖代码审查、文档生成等场景。', sourceUrl: 'https://example.com/ai-agent', sourceName: 'Medium' }
          ]
        }
      ],
      flashes: [
        { title: 'Stability AI 发布 Stable Diffusion 4', sourceName: 'Stability AI', sourceUrl: 'https://stability.ai/sd4', publishedAt: '2026-05-07T06:00:00.000Z' },
        { title: 'Hugging Face 推出免费 GPU 推理服务', sourceName: 'Hugging Face', sourceUrl: 'https://huggingface.co/blog/free-gpu', publishedAt: '2026-05-07T04:00:00.000Z' }
      ]
    };
  }

  /**
   * 获取分类的中文标签
   */
  function getCategoryLabel(category) {
    if (!category) return '未分类';
    return CATEGORIES[category] || category;
  }

  /**
   * 格式化相对时间
   */
  function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const now = Date.now();
    const date = new Date(isoString);
    const diffMs = now - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return '刚刚';
    if (diffMin < 60) return `${diffMin} 分钟前`;
    if (diffHour < 24) return `${diffHour} 小时前`;
    if (diffDay < 7) return `${diffDay} 天前`;
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  }

  /**
   * 格式化完整时间
   */
  function formatFullTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleString('zh-CN', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  return {
    getItems, getDaily, getDailyByDate, getDailies,
    getCategoryLabel, formatRelativeTime, formatFullTime,
    CATEGORIES
  };
})();
