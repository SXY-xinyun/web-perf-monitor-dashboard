# 监控面板使用文档

## 功能一览

1. **概览**：FP / FCP / LCP / CLS 指标卡（相对阈值着色）
2. **趋势**：Recharts 面积图，展示会话内样本
3. **带宽与网络**：effectiveType、downlink、RTT、资源体积汇总
4. **资源瀑布图**：按 startTime / duration 绘制时间轴，可按 initiatorType 过滤
5. **告警中心**：超限记录列表
6. **阈值配置**：写入 IndexedDB，立即作用于当前采集
7. **会话列表**：切换实时 / 历史会话
8. **演示控件**：模拟慢资源、触发布局偏移（便于验收）

## 本地开发

```bash
npm install
npm run dev
```

浏览器打开终端提示的本地地址。面板挂载时会自动 `PerfMonitor.init()`，对当前页面做自监控。

## 静态构建与部署

```bash
npm run build
```

产物目录：`packages/dashboard/dist`。将其中文件上传至静态服务器即可，无需后端。

注意：数据保存在访问者本机 IndexedDB，换浏览器或清站数据会丢失历史会话。

## UI 说明

- 深色磨砂工业风：炭黑底、细边框、青绿强调色
- `LIVE` 表示正在查看当前采集会话；切换历史会话后为 `HISTORY`
- 演示控件仅在实时会话可用

## 指标状态色

| 状态 | 条件 |
|------|------|
| OK | 值 ≤ 阈值 × 0.8 |
| WARN | 值 ≤ 阈值 |
| ALERT | 值 > 阈值 |
| PENDING | 尚未采集到 |
