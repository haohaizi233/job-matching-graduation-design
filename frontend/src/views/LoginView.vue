<script setup lang="ts">
import { ref } from 'vue'

import AuthCard from '@/components/login/AuthCard.vue'
import PortalHeroMedia from '@/components/login/PortalHeroMedia.vue'
import { useToast } from '@/composables/useToast'
import type { AuthMode } from '@/types'

import brandCap from '@/assets/art/brand-cap.png'

const mode = ref<AuthMode>('login')
const authDialog = ref<HTMLDialogElement | null>(null)
const authOpen = ref(false)
const { show } = useToast()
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

    <main class="page-hero" aria-label="就业匹配门户">
      <PortalHeroMedia />
      <section class="portal-summary" aria-labelledby="portal-heading">
        <h1 id="portal-heading">让每一份热爱，找到未来的方向。</h1>
        <p>简历智能解析、能力画像、岗位推荐与智能匹配。</p>
      </section>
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
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #f6f9fe;
  color: #101c44;
}
.site-header {
  flex-shrink: 0;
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
  flex: 1 1 auto;
  min-height: min(56.25vw, 350px);
  background: #dcecff;
}
.portal-summary {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.account-dialog {
  position: fixed;
  inset: 84px clamp(12px, 4vw, 64px) auto auto;
  width: min(420px, calc(100% - 24px));
  max-width: none;
  max-height: calc(100vh - 96px);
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
  flex-shrink: 0;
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
.page-hero:has([data-requested-layout='still']) .portal-summary {
  position: relative;
  width: min(100%, 35rem);
  height: auto;
  padding: clamp(28px, 9vw, 72px) clamp(18px, 6vw, 48px);
  overflow: visible;
  clip-path: none;
  white-space: normal;
  color: #142f56;
  text-shadow: 0 1px 4px #edf7ff;
}
.portal-summary h1 {
  max-width: 11em;
  margin: 0 0 12px;
  font-size: clamp(26px, 5.6vw, 42px);
  line-height: 1.25;
}
.portal-summary p {
  margin: 0;
  font-size: clamp(14px, 2.3vw, 17px);
  line-height: 1.55;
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
