import { expect, test, type Page } from '@playwright/test'

const wide = { width: 2560, height: 1080 }
const standard = { width: 1440, height: 900 }
const phone = { width: 390, height: 844 }
const hero = (page: Page) => page.locator('.hero-background')
const movie = (page: Page) => hero(page).locator('video')
const mediaUrl = /\/login-background(?:-wide)?(?:-[\w-]+)?\.mp4(?:\?.*)?$/
const widePoster = /\/login-background-wide-poster(?:-[\w-]+)?\.webp(?:\?.*)?$/
const storageKey = 'jm.portal.motion-paused.v1'

async function open(page: Page, size = standard) {
  await page.setViewportSize(size)
  await page.goto('/#/login')
  await expect(hero(page).locator('img')).toBeVisible()
}

async function checkPlayback(page: Page) {
  const supported = await movie(page).evaluate(v => !!(v as HTMLVideoElement).canPlayType('video/mp4; codecs="avc1.640033"'))
  if (!supported) {
    test.info().annotations.push({ type: 'media-capability', description: 'H.264 unavailable; verified real decoder failure and poster fallback.' })
    await expect(hero(page)).toHaveAttribute('data-playback', 'error')
    await expect(hero(page).locator('img')).toBeVisible()
    await expect(movie(page)).not.toHaveClass(/is-visible/)
    return false
  }
  await expect.poll(() => movie(page).evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0.15)
  await expect(movie(page)).toHaveClass(/is-visible/)
  return true
}

test.beforeEach(async ({ page }, info) => {
  const faults: string[] = []
  page.on('pageerror', error => faults.push(error.message))
  page.on('console', msg => {
    if (msg.type() !== 'error') return
    const injected = info.title.includes('[network injection]')
      && msg.text().includes('Failed to load resource')
      && (mediaUrl.test(msg.location().url) || widePoster.test(msg.location().url))
    if (!injected) faults.push(msg.text())
  })
  page.on('requestfailed', request => {
    const injected = info.title.includes('[network injection]')
      && (mediaUrl.test(request.url()) || widePoster.test(request.url()))
    if (request.failure()?.errorText !== 'net::ERR_ABORTED' && !injected) {
      faults.push(request.url() + ' ' + request.failure()?.errorText)
    }
  })
  page.on('response', response => {
    if ((response.request().resourceType() === 'media' || response.request().resourceType() === 'image')
      && response.status() >= 400) faults.push(response.url() + ' ' + response.status())
  })
  await page.addInitScript(() => {
    window.addEventListener('unhandledrejection', event => console.error('Unhandled promise rejection', event.reason))
  })
  mediaFaults.set(page, faults)
})

const mediaFaults = new WeakMap<Page, string[]>()
test.afterEach(async ({ page }) => {
  expect(mediaFaults.get(page)).toEqual([])
})

test('E16-01 standard and E16-02 wide use the intended source [real media]', async ({ page }) => {
  await open(page)
  await expect(hero(page)).toHaveAttribute('data-layout', 'standard')
  await expect(movie(page)).toHaveAttribute('src', /login-background\.mp4/)
  const supported = await checkPlayback(page)
  if (supported) expect(await movie(page).evaluate(v => (v as HTMLVideoElement).videoWidth)).toBe(1280)
  await page.setViewportSize(wide)
  await expect(hero(page)).toHaveAttribute('data-layout', 'wide')
  await expect(movie(page)).toHaveAttribute('src', /login-background-wide\.mp4/)
  await checkPlayback(page)
  if (supported) expect(await movie(page).evaluate(v => (v as HTMLVideoElement).videoWidth)).toBe(2560)
})

test('E16-03 still mode and E16-14 phone/tablet layouts [layout]', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => { if (r.resourceType() === 'media') requests.push(r.url()) })
  for (const size of [{ width: 320, height: 568 }, phone, { width: 768, height: 1024 }, { width: 750, height: 390 }]) {
    await open(page, size)
    await expect(hero(page)).toHaveAttribute('data-layout', 'still')
    await expect(hero(page).locator('img')).toHaveAttribute('src', /portal-campus-mobile/)
    await expect(movie(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /找到未来的方向/ })).toBeInViewport()
    await expect(page.getByRole('button', { name: '立即登录' })).toBeInViewport()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
  // A phone rotated after load can be wider than the still-mode width threshold.
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  }))
  await expect(hero(page)).toHaveAttribute('data-layout', 'still')
  await expect(movie(page)).toHaveCount(0)
  await page.setViewportSize(phone)
  await expect(hero(page)).toHaveAttribute('data-layout', 'still')
  expect(requests).toEqual([])
})

test('E16-04 hysteresis; E16-05 and E16-17 resize transaction [network injection]', async ({ page }) => {
  let release!: () => void
  let requested!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const started = new Promise<void>(resolve => { requested = resolve })
  await page.route(widePoster, async route => {
    if (route.request().resourceType() !== 'image') return route.continue()
    requested()
    await gate
    await route.continue().catch(() => {})
  })
  try {
    await open(page)
    const old = await movie(page).elementHandle()
    const previousPoster = await hero(page).locator('img').getAttribute('src')
    await page.setViewportSize(wide)
    await started
    await expect(hero(page)).toHaveAttribute('data-layout', 'standard')
    await expect(hero(page).locator('img')).toHaveAttribute('src', previousPoster!)
    await expect(movie(page)).toHaveCount(1)
    await page.setViewportSize(phone)
    await expect(hero(page)).toHaveAttribute('data-layout', 'still')
    await expect(movie(page)).toHaveCount(0)
    release()
    await expect(hero(page).locator('img')).toHaveAttribute('src', /portal-campus-mobile/)
    await page.setViewportSize(wide)
    await expect(hero(page)).toHaveAttribute('data-layout', 'wide')
    // ResizeObserver observes hero content height, which remains stable here.
    const middle = await hero(page).evaluate(el => Math.round(el.clientHeight * 2.05))
    await page.setViewportSize({ width: middle, height: 1080 })
    await expect(hero(page)).toHaveAttribute('data-requested-layout', 'wide')
    await expect(movie(page)).toHaveCount(1)
    await old?.evaluate(v => {
      v.dispatchEvent(new Event('playing'))
      v.dispatchEvent(new Event('error'))
    })
    await checkPlayback(page)
    await page.setViewportSize(standard)
    await expect(hero(page)).toHaveAttribute('data-layout', 'standard')
    await expect(movie(page)).toHaveCount(1)
    await page.setViewportSize({ width: middle, height: 1080 })
    await expect(hero(page)).toHaveAttribute('data-requested-layout', 'standard')
  } finally {
    release()
  }
})

test('E16-06 failed video preserves the poster [network injection]', async ({ page }) => {
  await page.route(mediaUrl, route => route.request().resourceType() === 'media' ? route.abort() : route.continue())
  await open(page)
  await expect(hero(page)).toHaveAttribute('data-playback', 'error')
  await expect(hero(page).locator('img')).toBeVisible()
  await expect(movie(page)).not.toHaveClass(/is-visible/)
})

test('E16-07 failed wide poster falls back to the standard poster [network injection]', async ({ page }) => {
  await page.route(widePoster, route => route.request().resourceType() === 'image' ? route.abort() : route.continue())
  await open(page, wide)
  await expect(hero(page)).toHaveAttribute('data-layout', 'wide')
  await expect(hero(page).locator('img')).toHaveAttribute('src', /login-background-poster/)
})

test('E16-08 autoplay denial leaves the poster and permits retry [event simulation]', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    let first = true
    HTMLMediaElement.prototype.play = function () {
      if (!first) return play.call(this)
      first = false
      return Promise.reject(new DOMException('Injected autoplay denial', 'NotAllowedError'))
    }
  })
  await open(page)
  await expect(hero(page)).toHaveAttribute('data-playback', 'error')
  await expect(hero(page).locator('img')).toBeVisible()
  await page.getByRole('button', { name: '播放背景动画' }).click()
  await checkPlayback(page)
})

test('E16-09 pause, E16-10 resume, E16-11 persisted preference [real media]', async ({ page }) => {
  await open(page)
  if (!await checkPlayback(page)) return
  const pause = page.getByRole('button', { name: '暂停背景动画' })
  await pause.focus()
  await page.keyboard.press('Space')
  await expect(hero(page)).toHaveAttribute('data-playback', 'paused')
  await expect(movie(page)).toHaveJSProperty('paused', true)
  await expect(movie(page)).toHaveClass(/is-visible/)
  await page.setViewportSize(wide)
  await expect(hero(page)).toHaveAttribute('data-layout', 'wide')
  await expect(movie(page)).toHaveJSProperty('paused', true)
  await page.reload()
  await expect(hero(page)).toHaveAttribute('data-playback', 'paused')
  await expect(movie(page)).toHaveJSProperty('paused', true)
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('true')
  await page.getByRole('button', { name: '播放背景动画' }).click()
  await checkPlayback(page)
})

test('E16-12 reduced motion avoids the MP4 [layout and requests]', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => { if (r.resourceType() === 'media') requests.push(r.url()) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, wide)
  await expect(movie(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /背景动画/ })).toHaveCount(0)
  expect(requests).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await checkPlayback(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(movie(page)).toHaveCount(0)
})

test('E16-13 visibility and buffer timeout [event simulation with real media]', async ({ page }) => {
  await open(page)
  if (!await checkPlayback(page)) return
  const visibility = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await visibility(true)
  await expect(movie(page)).toHaveJSProperty('paused', true)
  await visibility(false)
  await expect(hero(page)).toHaveAttribute('data-playback', 'playing')
  await page.clock.install()
  await movie(page).dispatchEvent('waiting')
  await expect(hero(page)).toHaveAttribute('data-playback', 'buffering')
  await expect(movie(page)).toHaveClass(/is-visible/)
  await page.clock.fastForward(11_000)
  await expect(hero(page)).toHaveAttribute('data-playback', 'error')
  await expect(movie(page)).not.toHaveClass(/is-visible/)
})

test('E16-15 login and E16-16 registration recover launcher focus [DOM]', async ({ page }) => {
  await open(page, { width: 320, height: 568 })
  const panel = page.getByRole('dialog')
  for (const [name, field] of [['立即登录', '#username'], ['立即注册', '#confirmPassword']]) {
    const opener = page.getByRole('button', { name })
    await opener.click()
    await expect(panel.locator(field)).toBeVisible()
    expect(await panel.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(opener).toBeFocused()
  }
})

test('E16-18 unmount releases the observer and visibility and motion listeners [instrumentation]', async ({ page }) => {
  await page.addInitScript(() => {
    const counters = { observer: 0, visibility: 0, motion: 0 }
    Reflect.set(window, '__portalResources', counters)
    const NativeObserver = ResizeObserver
    window.ResizeObserver = class extends NativeObserver {
      observe(target: Element, options?: ResizeObserverOptions) {
        if (target.classList.contains('hero-background')) counters.observer++
        super.observe(target, options)
      }
      disconnect() {
        counters.observer--
        super.disconnect()
      }
    }
    const add = EventTarget.prototype.addEventListener
    const remove = EventTarget.prototype.removeEventListener
    // Vite's development client also registers a visibility listener.
    const portalVisibility = (listener: EventListenerOrEventListenerObject | null) =>
      typeof listener === 'function' && listener.name === 'syncVisibility'
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (this === document && type === 'visibilitychange' && portalVisibility(listener)) counters.visibility++
      if (this instanceof MediaQueryList && this.media === '(prefers-reduced-motion: reduce)' && type === 'change') counters.motion++
      add.call(this, type, listener, options)
    }
    EventTarget.prototype.removeEventListener = function (type, listener, options) {
      if (this === document && type === 'visibilitychange' && portalVisibility(listener)) counters.visibility--
      if (this instanceof MediaQueryList && this.media === '(prefers-reduced-motion: reduce)' && type === 'change') counters.motion--
      remove.call(this, type, listener, options)
    }
  })
  const resources = () => page.evaluate(() => Reflect.get(window, '__portalResources'))
  await open(page)
  await expect.poll(resources).toEqual({ observer: 1, visibility: 1, motion: 1 })
  await page.evaluate(() => { location.hash = '/oauth/complete' })
  await expect(hero(page)).toHaveCount(0)
  await expect.poll(resources).toEqual({ observer: 0, visibility: 0, motion: 0 })
  await page.evaluate(() => { location.hash = '/login' })
  await expect(hero(page).locator('img')).toBeVisible()
  await expect.poll(resources).toEqual({ observer: 1, visibility: 1, motion: 1 })
})
