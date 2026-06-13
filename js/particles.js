/**
 * 粒子背景效果模块
 * 使用 Canvas 绘制动态粒子网络，营造科技感背景
 */

const Particles = (() => {
  'use strict';

  let canvas = null;
  let ctx = null;
  let particles = [];
  let animationId = null;
  let mouseX = -1000;
  let mouseY = -1000;
  let isRunning = false;

  /** 配置 */
  const CONFIG = {
    count: 60,          // 粒子数量
    size: 1.5,          // 粒子大小
    speed: 0.3,         // 移动速度
    connectDist: 120,   // 连线距离
    connectWidth: 0.5,  // 连线宽度
    color: '0, 170, 255', // RGB
    opacity: 0.3,       // 整体透明度
    mouseRadius: 150    // 鼠标影响半径
  };

  /**
   * 初始化粒子系统
   */
  function init() {
    canvas = document.getElementById('particles');
    if (!canvas) return;

    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);

    // 鼠标追踪
    document.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    document.addEventListener('mouseleave', () => {
      mouseX = -1000;
      mouseY = -1000;
    });

    createParticles();
    start();
  }

  /**
   * 调整 Canvas 尺寸
   */
  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  /**
   * 创建粒子
   */
  function createParticles() {
    particles = [];
    for (let i = 0; i < CONFIG.count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * CONFIG.speed,
        vy: (Math.random() - 0.5) * CONFIG.speed,
        size: CONFIG.size + Math.random() * 0.5
      });
    }
  }

  /**
   * 启动动画循环
   */
  function start() {
    if (isRunning) return;
    isRunning = true;
    animate();
  }

  /**
   * 停止动画循环
   */
  function stop() {
    isRunning = false;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  /**
   * 动画帧
   */
  function animate() {
    if (!isRunning) return;
    animationId = requestAnimationFrame(animate);

    const w = canvas.width;
    const h = canvas.height;

    // 清空画布
    ctx.clearRect(0, 0, w, h);

    // 更新粒子位置
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;

      // 边界反弹
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;

      // 边界约束
      p.x = Math.max(0, Math.min(w, p.x));
      p.y = Math.max(0, Math.min(h, p.y));

      // 鼠标排斥
      const dx = p.x - mouseX;
      const dy = p.y - mouseY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < CONFIG.mouseRadius && dist > 0) {
        const force = (CONFIG.mouseRadius - dist) / CONFIG.mouseRadius * 0.5;
        p.x += (dx / dist) * force;
        p.y += (dy / dist) * force;
      }
    });

    // 绘制连线
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < CONFIG.connectDist) {
          const alpha = (1 - dist / CONFIG.connectDist) * CONFIG.opacity;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(${CONFIG.color}, ${alpha})`;
          ctx.lineWidth = CONFIG.connectWidth;
          ctx.stroke();
        }
      }
    }

    // 绘制粒子
    particles.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${CONFIG.color}, ${CONFIG.opacity * 1.5})`;
      ctx.fill();
    });
  }

  return {
    init,
    start,
    stop
  };
})();
