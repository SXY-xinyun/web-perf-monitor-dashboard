# SDK 使用文档

包名：`@perf-monitor/sdk`

## 安装

在 monorepo 内通过 workspace 引用；独立使用时先构建：

```bash
npm run build -w @perf-monitor/sdk
```

产物：`packages/sdk/dist`（ESM + CJS + `.d.ts`）。

## 初始化

```ts
import { PerfMonitor } from '@perf-monitor/sdk'

const monitor = PerfMonitor.init({
  sampleRate: 1,           // 采样率 0–1
  dbName: 'perf-monitor-db',
  autoPersist: true,
  thresholds: {
    fp: 1000,   // ms
    fcp: 1800,  // ms
    lcp: 2500,  // ms
    cls: 0.1,   // 无量纲
  },
})
```

`init` 为单例：重复调用会返回同一实例，并可更新阈值。

## 采集指标

| 指标 | API | 说明 |
|------|-----|------|
| FP / FCP | `PerformanceObserver` + `paint` | 含 buffered 补采 |
| LCP | `largest-contentful-paint` | 页面隐藏时 flush |
| CLS | `layout-shift` | 忽略 `hadRecentInput`，会话窗口累加 |
| 资源 | `resource` | name、initiatorType、时序与体积 |
| 带宽 | `navigator.connection` | 不可用时用传输估算 Mbps |

## 订阅与快照

```ts
const unsub = monitor.subscribe((snapshot) => {
  // metrics / samples / resources / bandwidth / alerts
})

const snap = monitor.getSnapshot()
```

## 会话与阈值

```ts
await monitor.listSessions()
await monitor.getSession(id)
await monitor.deleteSession(id)

monitor.getThresholds()
await monitor.setThresholds({ fcp: 1500, cls: 0.05 })
```

阈值与会话均写入 IndexedDB，刷新页面后仍可读取历史会话。

## 停止采集

```ts
monitor.stop()
```

`stop()` 会断开全部 `PerformanceObserver`、清除定时器与网络监听，避免页面多次挂载造成重复监听与内存泄漏。React 组件应在 `useEffect` 清理函数中调用。

## 资源过滤

采集端会自动丢弃：

- 无效 URL（`data:` / `blob:` / `chrome-extension:` 等）
- 时序异常或不完整的 Resource Timing 条目
- 超长第三方资源（默认 duration > 30s）
- 缓冲超过 200 条时仅保留最近窗口
