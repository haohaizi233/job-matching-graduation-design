<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import AuthCard from '@/components/login/AuthCard.vue'
import { useToast } from '@/composables/useToast'
import type { AuthMode } from '@/types'

import brandCap from '@/assets/art/brand-cap.png'
import backgroundPoster from '@/assets/images/illustration/login-background-poster.webp'
import backgroundVideo from '@/assets/images/illustration/login-background.mp4'

const mode = ref<AuthMode>('login')
const authDialog = ref<HTMLDialogElement | null>(null)
const authOpen = ref(false)
const { show } = useToast()
const posterReady = ref(false)
const videoPlaying = ref(false)
const reducedMotion = ref(true)
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')

function syncMotionPreference() {
  reducedMotion.value = motionPreference.matches
  if (reducedMotion.value) videoPlaying.value = false
}

onMounted(() => {
  syncMotionPreference()
  motionPreference.addEventListener('change', syncMotionPreference)
})
onUnmounted(() => motionPreference.removeEventListener('change', syncMotionPreference))

function openAuth(nextMode: 'login' | 'register') {
  mode.value = nextMode
  authDialog.value?.show()
  authOpen.value = true
}

function closeAuth() {
  authDialog.value?.close()
  authOpen.value = false
}

function handleFooter(name: string) {
  show(`${name}页面待接入实际内容`, 'top')
}
</script>

<template>
  <div class="login-page">
    <header class="site-header">
      <div class="brand">
        <img class="brand-logo" :src="brandCap" alt="毕业帽" />
        <span class="brand-title">大学生就业岗位画像与简历智能匹配系统</span>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="auth-entry"
          aria-haspopup="dialog"
          aria-controls="account-dialog"
          @click="openAuth('register')"
        >立即注册</button>
        <button
          type="button"
          class="auth-entry primary"
          aria-haspopup="dialog"
          aria-controls="account-dialog"
          @click="openAuth('login')"
        >立即登录</button>
      </div>
    </header>

    <main class="page-hero">
      <div class="hero-background" aria-hidden="true">
        <img
          :src="backgroundPoster"
          alt=""
          width="896"
          height="504"
          fetchpriority="high"
          :class="{ 'video-playing': videoPlaying }"
          @load="posterReady = true"
          @error="posterReady = true"
        />
        <video
          v-if="posterReady && !reducedMotion"
          :src="backgroundVideo"
          width="1280"
          height="720"
          autoplay
          muted
          loop
          playsinline
          :class="{ 'video-playing': videoPlaying }"
          @playing="videoPlaying = true"
          @error="videoPlaying = false"
        ></video>
      </div>

    </main>

    <dialog
      id="account-dialog"
      ref="authDialog"
      class="account-dialog"
      aria-label="账号登录与注册"
      @keydown.esc.stop.prevent="closeAuth"
    >
      <button type="button" class="close-auth" aria-label="收起账号面板" autofocus @click="closeAuth">×</button>
      <AuthCard v-if="authOpen" v-model:mode="mode" />
    </dialog>

    <footer class="site-footer">
      <span>© 2024 大学生就业岗位画像与简历智能匹配系统</span>
      <span class="pipe">|</span>
      <a href="#" @click.prevent="handleFooter('帮助中心')">帮助中心</a>
      <span class="pipe">|</span>
      <a href="#" @click.prevent="handleFooter('隐私政策')">隐私政策</a>
      <span class="pipe">|</span>
      <a href="#" @click.prevent="handleFooter('服务条款')">服务条款</a>
    </footer>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f6f9fe;
  color: #101c44;
}
.site-header {
  min-height: 70px;
  position: relative;
  z-index: 4;
  background: linear-gradient(90deg, #fafcff, #f7faff);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 50px;
  box-shadow: 0 1px 0 rgba(195, 206, 230, 0.25);
}
.brand {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}
.brand-logo {
  width: 51px;
  height: 52px;
  object-fit: contain;
  mix-blend-mode: multiply;
  flex-shrink: 0;
}
.brand-title {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.3px;
  color: #112049;
  white-space: nowrap;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.auth-entry {
  min-height: 40px;
  padding: 0 13px;
  border: 1px solid #c4d5f2;
  border-radius: 10px;
  color: #2470ff;
  background: linear-gradient(180deg, #fff, #f7faff);
  font-size: 14px;
  font-weight: 700;
}
.auth-entry:hover {
  border-color: #2469ff;
  background: #eff5ff;
}
.auth-entry.primary {
  color: #fff;
  background: #185acb;
  border-color: #185acb;
}
.auth-entry.primary:hover {
  background: #124cae;
}

.page-hero {
  position: relative;
  isolation: isolate;
  flex: 1;
  min-height: min(56.25vw, 350px);
  background: #10254b;
}
.hero-background {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  container-type: size;
}
.hero-background img,
.hero-background video {
  grid-area: 1 / 1;
  display: block;
  width: min(100%, calc(100cqh * 16 / 9));
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: contain;
}
.hero-background img.video-playing,
.hero-background video {
  opacity: 0;
}
.hero-background video.video-playing {
  opacity: 1;
}

.account-dialog {
  position: fixed;
  inset: 84px clamp(12px, 4vw, 64px) auto auto;
  width: min(420px, calc(100% - 24px));
  max-width: none;
  max-height: calc(100dvh - 96px);
  margin: 0;
  padding: 0;
  border: 1px solid #dce5f3;
  border-radius: 20px;
  background: #fff;
  color: inherit;
  box-shadow: 0 18px 55px #10254b45;
  z-index: 8;
}
.close-auth {
  position: absolute;
  top: 20px;
  right: 20px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 10px;
  background: #eff4fb;
  color: #324869;
  font-size: 24px;
  line-height: 1;
}
.close-auth:hover {
  background: #e2edfc;
}

.site-footer {
  height: 52px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 13px;
  font-size: 12.5px;
  color: #8994aa;
  background: #f7faff;
  border-top: 1px solid rgba(207, 220, 241, 0.45);
}
.site-footer a:hover {
  color: #2469ff;
}
.site-footer .pipe {
  color: #a3afc3;
}

@media (max-width: 1150px) {
  .site-header {
    padding: 0 30px;
  }
  .brand-title {
    font-size: 18px;
  }
}
@media (max-width: 900px) {
  .site-header {
    min-height: 66px;
    padding: 0 22px;
  }
  .brand-title {
    font-size: clamp(12px, 2.2vw, 18px);
    white-space: normal;
    line-height: 1.3;
  }
  .brand-logo {
    height: 43px;
    width: 43px;
  }
}
@media (max-width: 520px) {
  .site-header {
    padding: 0 13px;
    gap: 10px;
  }
  .brand {
    gap: 5px;
  }
  .brand-title {
    font-size: 12px;
  }
  .brand-logo {
    width: 35px;
    height: 38px;
  }
  .auth-entry {
    min-height: 36px;
    padding: 0 8px;
    font-size: 12px;
  }
  .account-dialog {
    right: 12px;
  }
  .site-footer {
    flex-wrap: wrap;
    height: auto;
    min-height: 54px;
    padding: 10px;
    font-size: 10.5px;
    gap: 6px;
  }
}
</style>
