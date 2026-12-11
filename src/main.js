import { createApp } from 'vue';
import App from './App.vue';
import { pinia, useThemeStore } from './stores';
import { router } from './router';
import 'vant/lib/index.css';
import './styles.css';
import './ingredients.css';
import './tablet.css';
import './themes/starfolk.css';

// Restore appearance before waiting for the Mock API or mounting any page.
useThemeStore(pinia).apply();

async function bootstrap() {
  if (import.meta.env.VITE_USE_MOCK !== 'false') {
    const { worker } = await import('./mocks/browser');
    await worker.start({
      quiet: true,
      onUnhandledFrame: 'bypass',
      serviceWorker: {
        url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
        options: { scope: import.meta.env.BASE_URL },
      },
    });
  }
  createApp(App).use(pinia).use(router).mount('#app');
}
bootstrap().catch(() => {
  const root = document.querySelector('#app');
  const message = document.createElement('p');
  message.className = 'startup-error';
  message.textContent = '页面暂时未能启动，请刷新重试。';
  const retry = document.createElement('button');
  retry.textContent = '重新加载';
  retry.onclick = () => location.reload();
  message.appendChild(retry);
  root.appendChild(message);
});
