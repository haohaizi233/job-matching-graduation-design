<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import campus from '@/assets/images/illustration/portal-campus-mobile.webp'
import standardPoster from '@/assets/images/illustration/login-background-poster.webp'
import standardVideo from '@/assets/images/illustration/login-background.mp4'
import widePoster from '@/assets/images/illustration/login-background-wide-poster.webp'
import wideVideo from '@/assets/images/illustration/login-background-wide.mp4'

type Layout = 'still' | 'standard' | 'wide'
type Playback = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'error'

const posters: Record<Layout, string> = { still: campus, standard: standardPoster, wide: widePoster }
const pauseKey = 'jm.portal.motion-paused.v1'
const bufferLimit = 10_000

const container = ref<HTMLElement | null>(null)
const video = ref<HTMLVideoElement | null>(null)
const requested = ref<Layout | null>(null)
const active = ref<{ layout: Layout; poster: string } | null>(null)
const playback = ref<Playback>('idle')
const hasFrame = ref(false)
const reducedMotion = ref(true)
const pageVisible = ref(false)
const userPaused = ref(false)

const source = computed(() => active.value?.layout === 'wide' ? wideVideo : standardVideo)
const videoAllowed = computed(() => !!active.value && active.value.layout !== 'still'
  && requested.value !== 'still' && !reducedMotion.value)
const shouldPlay = computed(() => videoAllowed.value && pageVisible.value && !userPaused.value)
const showVideo = computed(() => hasFrame.value && playback.value !== 'error')
const canPause = computed(() => shouldPlay.value && playback.value !== 'error')

let observer: ResizeObserver | undefined
let motion: MediaQueryList | undefined
let pendingPoster: HTMLImageElement | undefined
let generation = 0
let playAttempt = 0
let bufferTimer: ReturnType<typeof setTimeout> | undefined
let reloadOnRetry = false

function selectLayout(width: number, height: number) {
  if (width <= 0 || height <= 0) return
  const ratio = width / height
  const narrow = requested.value === 'still'
    ? width < 820 || height < 380 || ratio < 1.22
    : width < 800 || height < 360 || ratio < 1.15
  const next = narrow ? 'still' : ratio >= (requested.value === 'wide' ? 2 : 2.1) ? 'wide' : 'standard'
  if (next !== requested.value) void prepareLayout(next)
}

async function prepareLayout(layout: Layout) {
  requested.value = layout
  const current = ++generation
  pendingPoster?.removeAttribute('src')
  pendingPoster = undefined
  if (active.value?.layout === layout) return

  const image = new Image()
  pendingPoster = image
  image.fetchPriority = 'high'
  let poster = posters[layout]
  image.src = poster
  try {
    await image.decode()
  } catch {
    if (generation !== current) return
    poster = active.value?.poster ?? ''
    if (!poster && layout !== 'standard') {
      image.src = standardPoster
      try {
        await image.decode()
        poster = standardPoster
      } catch {
        // The theme color remains available if both images fail.
      }
    }
  }
  if (generation !== current) return
  pendingPoster = undefined
  active.value = { layout, poster }
}

function clearBufferTimer() {
  clearTimeout(bufferTimer)
  bufferTimer = undefined
}

function fail(element: HTMLVideoElement, reload = false) {
  clearBufferTimer()
  reloadOnRetry = reload
  playback.value = 'error'
  element.pause()
}

function monitorBuffer(element: HTMLVideoElement) {
  if (!shouldPlay.value || bufferTimer !== undefined) return
  bufferTimer = setTimeout(() => {
    bufferTimer = undefined
    if (element === video.value && shouldPlay.value) fail(element, true)
  }, bufferLimit)
}

function syncPlayback(element: HTMLVideoElement | null) {
  clearBufferTimer()
  const attempt = ++playAttempt
  if (!element) return
  if (!shouldPlay.value) {
    element.pause()
    if (playback.value !== 'error') playback.value = 'paused'
    return
  }
  if (playback.value === 'error') return
  playback.value = hasFrame.value ? 'buffering' : 'loading'
  monitorBuffer(element)
  void element.play().catch((error: DOMException) => {
    if (attempt !== playAttempt || element !== video.value || !shouldPlay.value) return
    if (error.name === 'AbortError') return
    // A policy denial needs a user gesture, while an unsupported source needs a fresh load.
    fail(element, error.name === 'NotSupportedError')
  })
}

function release(element: HTMLVideoElement) {
  element.pause()
  element.removeAttribute('src')
  element.load()
}

watch([video, shouldPlay], ([element], [previous]) => {
  if (element !== previous) {
    if (previous) release(previous)
    hasFrame.value = false
    reloadOnRetry = false
    playback.value = 'idle'
  }
  syncPlayback(element)
}, { flush: 'post' })

function onMedia(event: Event) {
  const element = video.value
  if (!element || event.currentTarget !== element || playback.value === 'error') return
  switch (event.type) {
    case 'playing':
      if (!shouldPlay.value) {
        element.pause()
        return
      }
      clearBufferTimer()
      hasFrame.value = true
      playback.value = 'playing'
      break
    case 'pause':
      if (element.paused && !shouldPlay.value) playback.value = 'paused'
      break
    case 'waiting':
    case 'stalled':
      if (!shouldPlay.value) return
      playback.value = hasFrame.value ? 'buffering' : 'loading'
      monitorBuffer(element)
      break
    case 'error':
      fail(element, true)
      break
  }
}

function togglePlayback() {
  const retry = playback.value === 'error'
  userPaused.value = canPause.value
  try {
    localStorage.setItem(pauseKey, userPaused.value ? 'true' : 'false')
  } catch {
    // The current session still honors the preference.
  }
  if (retry && video.value) {
    const element = video.value
    playback.value = 'idle'
    if (reloadOnRetry) element.load()
    syncPlayback(element)
  }
}

function syncMotion() {
  reducedMotion.value = motion?.matches ?? true
}

function syncVisibility() {
  pageVisible.value = !document.hidden
}

onMounted(() => {
  const element = container.value
  if (!element) return
  try {
    userPaused.value = localStorage.getItem(pauseKey) === 'true'
  } catch {
    // Storage can be disabled in the browser.
  }
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotion()
  syncVisibility()
  motion.addEventListener('change', syncMotion)
  document.addEventListener('visibilitychange', syncVisibility)
  const { width, height } = element.getBoundingClientRect()
  selectLayout(width, height)
  observer = new ResizeObserver(([entry]) => selectLayout(entry.contentRect.width, entry.contentRect.height))
  observer.observe(element)
})

onBeforeUnmount(() => {
  ++generation
  ++playAttempt
  pendingPoster?.removeAttribute('src')
  clearBufferTimer()
  observer?.disconnect()
  motion?.removeEventListener('change', syncMotion)
  document.removeEventListener('visibilitychange', syncVisibility)
  if (video.value) release(video.value)
})
</script>

<template>
  <div
    ref="container"
    class="hero-background"
    :data-layout="active?.layout"
    :data-requested-layout="requested"
    :data-playback="playback"
    :style="active?.poster ? { '--hero-poster': `url(${active.poster})` } : undefined"
  >
    <img
      v-if="active?.poster"
      class="hero-poster"
      :src="active.poster"
      alt=""
      fetchpriority="high"
    />
    <video
      v-if="videoAllowed"
      :key="source"
      ref="video"
      :src="source"
      :class="{ 'is-visible': showVideo }"
      aria-hidden="true"
      preload="none"
      muted
      loop
      playsinline
      @playing="onMedia"
      @pause="onMedia"
      @waiting="onMedia"
      @stalled="onMedia"
      @error="onMedia"
    />
    <button
      v-if="videoAllowed"
      type="button"
      class="motion-control"
      :aria-label="canPause ? '暂停背景动画' : '播放背景动画'"
      @click="togglePlayback"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
        <path v-if="canPause" d="M8 5h3v14H8zm5 0h3v14h-3z" />
        <path v-else d="M8 5v14l11-7z" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.hero-background {
  position: absolute;
  inset: 0;
  overflow: clip;
  pointer-events: none;
}
.hero-background::before {
  content: '';
  position: absolute;
  inset: -30px;
  background: var(--hero-poster, none) center / cover no-repeat;
  filter: blur(24px);
  opacity: 0.42;
}
.hero-background[data-layout='still']::before {
  display: none;
}
.hero-background video,
.hero-poster {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.hero-background[data-layout='still'] .hero-poster {
  object-fit: cover;
  object-position: 65% center;
}
.hero-background video {
  opacity: 0;
  transition: opacity 180ms ease-out;
}
.hero-background video.is-visible {
  opacity: 1;
}
.motion-control {
  position: absolute;
  right: clamp(12px, 2.5vw, 36px);
  bottom: 16px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid #fff9;
  background: #173a65b8;
  color: #fff;
  backdrop-filter: blur(6px);
  pointer-events: auto;
}
.motion-control:hover {
  background: #173a65e6;
}
</style>
