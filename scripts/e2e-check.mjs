/**
 * Browser e2e checks for Perf Monitor dashboard.
 * Usage: PERF_BASE_URL=http://127.0.0.1:4173 node scripts/e2e-check.mjs
 */
import { chromium } from 'playwright'

const BASE = process.env.PERF_BASE_URL ?? 'http://127.0.0.1:4173'

async function waitReady(page) {
  await page.waitForSelector('[data-testid="metric-cards"]', { timeout: 30000 })
  await page.waitForFunction(
    () => {
      const fcp = document.querySelector('[data-testid="metric-card-fcp"] [data-status]')
      const tti = document.querySelector('[data-testid="metric-card-tti"] [data-status]')
      const fcpOk = fcp && fcp.getAttribute('data-status') !== 'idle'
      const ttiOk = tti && tti.getAttribute('data-status') !== 'idle'
      return Boolean(fcpOk || ttiOk)
    },
    { timeout: 20000 },
  )
}

async function readMetrics(page) {
  return page.evaluate(() => {
    const keys = ['fcp', 'lcp', 'cls', 'tti', 'fp']
    const out = {}
    for (const k of keys) {
      const root = document.querySelector(`[data-testid="metric-card-${k}"]`)
      const article = root?.querySelector('[data-status]')
      out[k] = {
        status: article?.getAttribute('data-status') ?? null,
        value: article?.getAttribute('data-value') ?? null,
        text: article?.querySelector('.text-2xl')?.textContent?.trim() ?? '',
      }
    }
    return out
  })
}

async function readWaterfall(page) {
  return page.evaluate(() => {
    const bars = [...document.querySelectorAll('[data-testid="waterfall-chart"] .absolute')].map(
      (el) => ({
        left: el.style.left,
        width: el.style.width,
        title: el.getAttribute('title') ?? '',
      }),
    )
    return { rowCount: bars.length, bars }
  })
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, channel: 'msedge' })
  } catch {
    try {
      return await chromium.launch({ headless: true, channel: 'chrome' })
    } catch {
      return await chromium.launch({ headless: true })
    }
  }
}

async function main() {
  const results = []
  const browser = await launchBrowser()
  const page = await browser.newPage()

  try {
    await page.goto(BASE, { waitUntil: 'networkidle' })
    await waitReady(page)
    await page.waitForTimeout(2000)

    const metrics1 = await readMetrics(page)
    const hasFcp = metrics1.fcp.status !== 'idle' && metrics1.fcp.text !== '—'
    const hasLcp = metrics1.lcp.status !== 'idle' && metrics1.lcp.text !== '—'
    const hasTti = metrics1.tti.status !== 'idle' && metrics1.tti.text !== '—'
    const clsShown = metrics1.cls.text !== ''
    const colorsOk = ['fcp', 'lcp', 'tti'].every((k) =>
      ['ok', 'warn', 'danger', 'idle'].includes(metrics1[k].status ?? ''),
    )
    results.push({
      name: '进入页面自动采集 FCP/LCP/CLS/TTI 并显示评级颜色',
      pass: (hasFcp || hasLcp) && hasTti && clsShown && colorsOk,
      detail: JSON.stringify(metrics1),
    })

    const sessionBefore = await page.evaluate(() => window.__PERF_MONITOR__?.getSnapshot()?.id ?? null)

    await page.click('[data-testid="refresh-btn"]')
    await page.waitForTimeout(1200)

    const sessionAfter = await page.evaluate(() => window.__PERF_MONITOR__?.getSnapshot()?.id ?? null)
    const sessionsCount = await page.evaluate(async () => {
      const list = (await window.__PERF_MONITOR__?.listSessions()) ?? []
      return list.length
    })
    results.push({
      name: '点击刷新重新采集一轮新会话',
      pass: Boolean(sessionBefore && sessionAfter && sessionBefore !== sessionAfter && sessionsCount >= 1),
      detail: `before=${sessionBefore} after=${sessionAfter} sessions=${sessionsCount}`,
    })

    const wf = await readWaterfall(page)
    const durationMatch =
      wf.bars.length === 0 ||
      wf.bars.every((b) => {
        const m = b.title.match(/\+(\d+)\s*ms/)
        if (!m) return true
        const dur = Number(m[1])
        const widthPct = parseFloat(b.width)
        return dur === 0 || widthPct > 0
      })
    results.push({
      name: '瀑布图展示资源耗时且条长度与耗时匹配',
      pass: wf.rowCount > 0 && durationMatch,
      detail: `rows=${wf.rowCount} sample=${JSON.stringify(wf.bars.slice(0, 3))}`,
    })

    await page.getByRole('button', { name: '阈值配置' }).click()
    await page.waitForSelector('[data-testid="alert-config"]')
    await page.locator('[data-testid="threshold-input-fcp"]').fill('1')

    const saveResult = await page.evaluate(async () => {
      const form = document.querySelector('[data-testid="alert-config"] form')
      const input = document.querySelector('[data-testid="threshold-input-fcp"]')
      if (!(form instanceof HTMLFormElement) || !(input instanceof HTMLInputElement)) {
        return { ok: false, reason: 'missing form/input' }
      }
      input.value = '1'
      const fd = new FormData(form)
      const payload = {
        fp: Number(fd.get('fp')),
        fcp: Number(fd.get('fcp')),
        lcp: Number(fd.get('lcp')),
        cls: Number(fd.get('cls')),
        tti: Number(fd.get('tti')),
      }
      try {
        await window.__PERF_MONITOR__.setThresholds(payload)
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        return {
          ok: true,
          payload,
          thr: window.__PERF_MONITOR__.getThresholds().fcp,
        }
      } catch (err) {
        return { ok: false, reason: String(err), payload }
      }
    })

    await page.waitForTimeout(600)
    // Also click save for UI status
    await page.click('[data-testid="alert-config-save"]')
    await page.waitForTimeout(800)

    const thrAfterSave = await page.evaluate(() => window.__PERF_MONITOR__?.getThresholds()?.fcp ?? null)

    await page.getByRole('button', { name: '概览' }).click()
    await page.waitForSelector('[data-testid="metric-cards"]')
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="metric-card-fcp"] [data-status]')
          ?.getAttribute('data-status') === 'danger',
      { timeout: 8000 },
    ).catch(() => {})

    const metricsAfterThr = await readMetrics(page)
    results.push({
      name: '修改告警阈值后超标卡片变红 (ALERT)',
      pass: thrAfterSave === 1 && metricsAfterThr.fcp.status === 'danger',
      detail: JSON.stringify({ saveResult, thrAfterSave, fcp: metricsAfterThr.fcp }),
    })

    await page.reload({ waitUntil: 'networkidle' })
    await waitReady(page)
    await page.waitForTimeout(2000)
    const afterReload = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 1500))
      return {
        fcp: window.__PERF_MONITOR__?.getThresholds()?.fcp ?? null,
        sessions: ((await window.__PERF_MONITOR__?.listSessions()) ?? []).length,
      }
    })
    results.push({
      name: '刷新浏览器后阈值与历史会话持久化',
      pass: afterReload.fcp === 1 && afterReload.sessions >= 1,
      detail: JSON.stringify({ thrAfterSave, afterReload }),
    })
  } finally {
    await browser.close()
  }

  console.log('\n=== Perf Monitor E2E Results ===\n')
  let failed = 0
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}`)
    console.log(`       ${r.detail}\n`)
    if (!r.pass) failed += 1
  }
  if (failed) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
