<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'

import standardPoster from '@/assets/images/illustration/login-background-poster.webp'
import standardVideo from '@/assets/images/illustration/login-background.mp4'
import widePoster from '@/assets/images/illustration/login-background-wide-poster.webp'
import wideVideo from '@/assets/images/illustration/login-background-wide.mp4'

type Layout = 'still' | 'standard' | 'wide'
type Playback = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

const container = ref<HTMLElement | null>(null)
const video = ref<HTMLVideoElement | null>(null)
const posterElement = ref<HTMLImageElement | null>(null)
const loadedPoster = ref('')
const layout = ref<Layout | null>(null)
const playback = ref<Playback>('idle')
const posterReady = ref(false)
const widePosterFailed = ref(false)
const reducedMotion = ref(true)
const visible = ref(false)

const posterIsWide = computed(() => layout.value === 'wide' && !widePosterFailed.value)
const poster = computed(() => posterIsWide.value ? widePoster : standardPoster)
const source = computed(() => layout.value === 'wide' ? wideVideo : standardVideo)
const videoAllowed = computed(() => layout.value !== null && layout.value !== 'still' && !reducedMotion.value)
const displayVideo = computed(() => playback.value === 'playing' || playback.value === 'paused')

let observer: ResizeObserver | undefined
let motion: MediaQueryList | undefined

function selectLayout(width: number, height: number) {
  if (width <= 0 || height <= 0) return
  const ratio = width / height
  // Keep a gap between entry and exit thresholds during interactive resizing.
  const narrow = layout.value === 'still'
    ? width < 820 || ratio < 1.22
    : width < 800 || ratio < 1.15
  layout.value = narrow ? 'still' : ratio >= (layout.value === 'wide' ? 2 : 2.1) ? 'wide' : 'standard'
}

function syncMotion() {
  reducedMotion.value = motion?.matches ?? true
}

function syncVisibility() {
  visible.value = !document.hidden
}

watch(layout, () => {
  video.value?.pause()
  posterReady.value = false
  widePosterFailed.value = false
  playback.value = 'idle'
}, { flush: 'sync' })

watch(videoAllowed, (allowed) => {
  if (!allowed) playback.value = 'idle'
}, { flush: 'sync' })

watch([video, visible], ([element, canPlay]) => {
  if (!element || playback.value === 'error') return
  if (!canPlay) {
    element.pause()
    return
  }
  if (!displayVideo.value) playback.value = 'loading'
  void element.play().catch((error: DOMException) => {
    if (element === video.value && visible.value && error.name !== 'AbortError') playback.value = 'error'
  })
}, { flush: 'post' })

function updatePlayback(event: Event, state: Playback) {
  if (event.currentTarget !== video.value || playback.value === 'error') return
  if (state === 'paused' && playback.value !== 'playing') return
  playback.value = state
}

function handlePoster(event: Event) {
  if (event.currentTarget !== posterElement.value) return
  if (event.type === 'error' && posterIsWide.value) {
    widePosterFailed.value = true
    return
  }
  if (event.type === 'load') loadedPoster.value = poster.value
  posterReady.value = true
}

onMounted(() => {
  const element = container.value
  if (!element) return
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

onBeforeUnmount(() => video.value?.pause())
onUnmounted(() => {
  observer?.disconnect()
  motion?.removeEventListener('change', syncMotion)
  document.removeEventListener('visibilitychange', syncVisibility)
})
</script>

<template>
  <div
    ref="container"
    class="hero-background"
    :data-layout="layout"
    :style="loadedPoster ? { '--hero-poster': `url(${loadedPoster})` } : undefined"
    aria-hidden="true"
  >
    <img
      v-if="layout"
      :key="layout"
      ref="posterElement"
      class="hero-poster"
      :src="poster"
      :width="posterIsWide ? 1280 : 896"
      :height="posterIsWide ? 540 : 504"
      alt=""
      fetchpriority="high"
      @load="handlePoster"
      @error="handlePoster"
    />
    <video
      v-if="videoAllowed && posterReady"
      :key="source"
      ref="video"
      :src="source"
      :width="layout === 'wide' ? 2560 : 1280"
      :height="layout === 'wide' ? 1080 : 720"
      :class="{ 'is-visible': displayVideo }"
      :autoplay="visible"
      preload="none"
      muted
      loop
      playsinline
      @playing="updatePlayback($event, 'playing')"
      @pause="updatePlayback($event, 'paused')"
      @error="updatePlayback($event, 'error')"
    />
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
.hero-background video,
.hero-poster {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.hero-background video {
  opacity: 0;
  transition: opacity 180ms ease-out;
}
.hero-background video.is-visible {
  opacity: 1;
}
</style>
