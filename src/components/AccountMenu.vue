<script setup>
import { reactive, ref, watch } from 'vue';
import { useAccountStore } from '../stores';
import { AVATARS, DEMO_ACCOUNT, MAX_NICKNAME_LENGTH } from '../domain/account';
import { BaseButton, BaseField, BaseSheet } from './ui';
import ProfileAvatar from './ProfileAvatar.vue';

const account = useAccountStore();
const showDemo = import.meta.env.VITE_USE_MOCK !== 'false';
const credentials = reactive({ username: '', password: '' });
const loginError = ref('');
const profileOpen = ref(false);
const profile = reactive({ nickname: '', avatar: '' });
const profileError = ref('');

watch(
  () => account.loginOpen,
  (open) => {
    if (open) return;
    credentials.password = '';
    loginError.value = '';
  },
);
watch(
  () => account.isSignedIn,
  (signedIn) => {
    if (!signedIn) profileOpen.value = false;
  },
);

function open() {
  if (!account.isSignedIn) {
    account.openLogin();
    return;
  }
  Object.assign(profile, account.profile);
  profileError.value = '';
  profileOpen.value = true;
}

async function logIn() {
  loginError.value = '';
  try {
    await account.logIn({ username: credentials.username.trim(), password: credentials.password });
  } catch (error) {
    loginError.value = error.message;
  }
}

async function save() {
  profileError.value = '';
  try {
    await account.update({ ...profile });
    profileOpen.value = false;
  } catch (error) {
    profileError.value = error.message;
  }
}

async function logOut() {
  profileError.value = '';
  try {
    await account.logOut();
    profileOpen.value = false;
  } catch (error) {
    profileError.value = error.message;
  }
}
</script>

<template>
  <button
    type="button"
    class="account-trigger"
    :aria-label="
      account.profile ? `编辑个人资料 · ${account.profile.nickname}` : '未登录，点击登录'
    "
    :aria-expanded="account.loginOpen || profileOpen"
    @click="open"
  >
    <ProfileAvatar :avatar="account.profile?.avatar" />
    <span v-if="account.profile" class="account-display-name">{{ account.profile.nickname }}</span>
  </button>

  <BaseSheet v-model="account.loginOpen" title="登录" size="compact" :dismissible="!account.busy">
    <form id="account-login" class="account-form" @submit.prevent="logIn">
      <BaseField v-model="credentials.username" label="账号" autocomplete="username" required />
      <BaseField
        v-model="credentials.password"
        label="密码"
        type="password"
        autocomplete="current-password"
        required
      />
      <p v-if="loginError" class="account-error" role="alert">{{ loginError }}</p>
      <p v-if="showDemo" class="muted">
        体验账号 {{ DEMO_ACCOUNT.username }}，密码 {{ DEMO_ACCOUNT.password }}
      </p>
    </form>
    <template #footer>
      <BaseButton
        block
        native-type="submit"
        form="account-login"
        :disabled="!credentials.username.trim() || !credentials.password"
        :loading="account.busy"
      >
        登录
      </BaseButton>
    </template>
  </BaseSheet>

  <BaseSheet v-model="profileOpen" title="个人资料" size="compact" :dismissible="!account.busy">
    <form id="account-profile" class="account-form" @submit.prevent="save">
      <BaseField
        v-model="profile.nickname"
        label="昵称"
        autocomplete="nickname"
        :maxlength="MAX_NICKNAME_LENGTH"
        required
      />
      <fieldset class="profile-avatar-picker">
        <legend>选择头像</legend>
        <div class="profile-avatar-options">
          <button
            v-for="option in AVATARS"
            :key="option.id"
            type="button"
            :aria-pressed="profile.avatar === option.id"
            :disabled="account.busy"
            @click="profile.avatar = option.id"
          >
            <ProfileAvatar :avatar="option.id" />
            {{ option.label }}
          </button>
        </div>
      </fieldset>
      <p v-if="profileError" class="account-error" role="alert">{{ profileError }}</p>
    </form>
    <template #footer>
      <div class="account-actions">
        <BaseButton variant="secondary" :disabled="account.busy" @click="logOut">
          退出登录
        </BaseButton>
        <BaseButton
          native-type="submit"
          form="account-profile"
          :disabled="!profile.nickname.trim()"
          :loading="account.busy"
        >
          保存资料
        </BaseButton>
      </div>
    </template>
  </BaseSheet>
</template>
