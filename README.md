# 星空——梵高 · 画中漫步

可交互的 3D 视觉展厅：用 Three.js 自定义着色器重建《星月夜》的笔触与流光，支持自由漫游、光照调节、截图，以及基于 MediaPipe 的摄像头手势控制（可选）。

## 在线体验

GitHub Pages: https://liuh40618-source.github.io/starry-night-gallery/

## 本地运行

```bash
npm install
npm run dev      # 开发服务器
npm run build    # 构建到 dist/
npm run start    # 本地预览构建产物（http://127.0.0.1:3000）
```

## 技术栈

- Three.js — WebGL 场景、自定义 GLSL 着色器
- MediaPipe Tasks Vision — 摄像头手势识别（WASM，本地模型）
- Vite — 构建；`base: './'` 保证任意子路径部署可用

## 目录

- `*.js` — 场景与交互源码（main / sky / inside / valley / horizon / sparks / hands 等）
- `public/` — 静态资源（贴图、WASM、手势模型），构建时复制到 `dist/`
- `dist/` — 已构建产物，GitHub Pages 由此分支提供
- `check.js` — Playwright 端到端自检脚本

## 说明

画作《星月夜》为公共领域作品。手势模型 MediaPipe Gesture Recognizer 遵循 Apache 2.0。
