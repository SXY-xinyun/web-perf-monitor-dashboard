# Visual Performance Monitoring Dashboard based on Web Performance API

基于 Web Performance API 的可视化性能监控面板。采集 FP / FCP / LCP / CLS、带宽与资源瀑布，深色工业风仪表盘，IndexedDB 本地持久化与超阈值告警。可静态部署。

**Stack:** React + TanStack Query + Recharts + Tailwind CSS


## 技术栈

- **SDK**：TypeScript + Web Performance API + IndexedDB
- **面板**：React 19 + TanStack Query + Recharts + Tailwind CSS 4 + Vite

## 快速开始

```bash
# 安装依赖（仓库根目录）
npm install

# 开发（面板，SDK 通过 Vite alias 直连源码）
npm run dev

# 构建 SDK + 静态面板
npm run build

# 预览构建产物
npm run preview
```

开发服务器默认：http://localhost:5173

## 交付物

| 交付物 | 位置 |
|--------|------|
| 指标采集 SDK | `packages/sdk` |
| 可部署静态面板 | `packages/dashboard/dist`（构建后） |
| 使用文档 | `docs/`、本 README |

## SDK 接入

```ts
import { PerfMonitor } from '@perf-monitor/sdk'

const monitor = PerfMonitor.init({
  sampleRate: 1,
  thresholds: { fp: 1000, fcp: 1800, lcp: 2500, cls: 0.1 },
})

monitor.subscribe((snapshot) => {
  console.log(snapshot.metrics, snapshot.resources, snapshot.alerts)
})

// 读取 / 更新阈值（持久化到 IndexedDB）
await monitor.setThresholds({ lcp: 2000 })
const sessions = await monitor.listSessions()
```

更多说明见：

- **[项目说明（架构 / 模块 / 指标 / 启动）](docs/项目说明.md)**
- [SDK 使用](docs/sdk.md)
- [面板使用](docs/dashboard.md)


## 部署

将 `packages/dashboard/dist` 部署到任意静态托管（Nginx、GitHub Pages、Vercel 静态等）。

Nginx 示例：

```nginx
server {
  listen 80;
  root /var/www/perf-monitor;
  index index.html;
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

## 工程要点

- **核心指标**：Paint / LCP / Layout Shift Observer
- **带宽**：`navigator.connection` + 资源 transferSize/duration 估算
- **瀑布图**：Resource Timing 时间轴可视化
- **本地持久化**：IndexedDB（会话、样本、资源、告警、阈值）
- **告警**：采集后与阈值比对，可在面板「阈值配置」调整
