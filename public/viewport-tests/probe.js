const modes = [
  { id: 'vh', label: '100vh', rule: 'height: 100vh', file: 'index.html' },
  { id: 'percent', label: '100%', rule: 'height: 100%', file: 'percent.html' },
  { id: 'dvh', label: '100dvh', rule: 'height: 100dvh', file: 'dvh.html' },
  { id: 'svh', label: '100svh', rule: 'height: 100svh', file: 'svh.html' },
  {
    id: 'twinkle',
    label: 'Twinkle 当前方案',
    rule: 'height: 100vh; height: 100dvh; display: grid',
    file: 'twinkle.html',
  },
];

const shell = document.querySelector('.probe-shell');
const mode = modes.find(({ id }) => id === shell.dataset.mode);
shell.innerHTML = `
  <main class="probe-content">
    <div class="probe-inner">
      <h1>视口测试 · ${mode.label}</h1>
      <p class="subheading"><code>${mode.rule}</code></p>
      <nav class="probe-links" aria-label="高度方案">
        ${modes
          .map(
            ({ id, label, file }) =>
              `<a href="./${file}"${id === mode.id ? ' aria-current="page"' : ''}>${label}</a>`,
          )
          .join('')}
      </nav>
      <div class="probe-layout">
        <section class="probe-card">
          <h2>当前尺寸</h2>
          <pre class="probe-report" id="probe-report"></pre>
          <div class="probe-actions">
            <button type="button" id="probe-copy">复制诊断</button>
            <span id="probe-feedback" role="status"></span>
          </div>
        </section>
        <section class="probe-card">
          <h2>转屏对照</h2>
          <p>横屏打开本页，再转到竖屏。检查两张卡片是否改为上下排列，以及绿色底栏是否完整可见。</p>
          <p>保持原页面转屏，最近的尺寸变化会保留在下方。切换上方链接可以对照其他高度方案。</p>
          <pre class="probe-report" id="probe-history"></pre>
        </section>
      </div>
    </div>
  </main>
  <footer class="probe-footer">底栏测试 · ${mode.label}</footer>
`;

const root = document.documentElement;
const content = shell.querySelector('.probe-content');
const layout = shell.querySelector('.probe-layout');
const footer = shell.querySelector('.probe-footer');
const report = document.querySelector('#probe-report');
const history = document.querySelector('#probe-history');
const feedback = document.querySelector('#probe-feedback');
const viewport = window.visualViewport;
const snapshots = [];
let pendingFrame;

const rounded = (value) => Math.round(value * 10) / 10;
const size = (width, height) => `${rounded(width)} × ${rounded(height)}`;

function measure() {
  const viewportTop = viewport?.offsetTop ?? 0;
  const viewportHeight = viewport?.height ?? window.innerHeight;
  const footerBounds = footer.getBoundingClientRect();
  const footerGap = rounded(viewportTop + viewportHeight - footerBounds.bottom);
  const footerVisible = footerBounds.top >= viewportTop - 1 && footerGap >= -1;
  const overflow = Math.max(
    root.scrollWidth - root.clientWidth,
    shell.scrollWidth - shell.clientWidth,
    content.scrollWidth - content.clientWidth,
    0,
  );
  const orientation = matchMedia('(orientation: landscape)').matches ? '横屏' : '竖屏';
  const columns = getComputedStyle(layout).getPropertyValue('--columns').trim();
  const panelLayout = columns === '2' ? '双列' : '单列';
  const layoutSize = size(root.clientWidth, root.clientHeight);
  const frameSize = size(shell.clientWidth, shell.clientHeight);
  const rem = rounded(parseFloat(getComputedStyle(root).fontSize));
  const visualSize = size(viewport?.width ?? window.innerWidth, viewportHeight);
  const scale = viewport ? String(Math.round(viewport.scale * 100) / 100) : '不可用';
  const browserOrientation = screen.orientation?.type ?? window.orientation ?? '不可用';
  const footerStatus = footerVisible ? '完整' : '遮挡';
  const footerPosition = footerGap < 0 ? `超出 ${-footerGap} px` : `距底部 ${footerGap} px`;
  const viewportSupport = ['100dvh', '100svh']
    .map((unit) => `${unit} ${CSS.supports('height', unit) ? '支持' : '不支持'}`)
    .join(' · ');

  report.textContent = [
    `浏览器窗口  ${size(window.innerWidth, window.innerHeight)} px`,
    `布局视口  ${layoutSize} px · ${orientation}`,
    `可视视口  ${visualSize} px · 缩放 ${scale}`,
    `测试页面  ${frameSize} px · ${panelLayout}`,
    `根字号    1 rem = ${rem} px`,
    `底栏      ${footerStatus} · ${footerPosition}`,
    `横向溢出  ${overflow} px`,
    `浏览器方向值  ${browserOrientation}`,
    viewportSupport,
  ].join('\n');

  const snapshot =
    `${orientation} · 布局 ${layoutSize} · 可视 ${visualSize}\n` +
    `页面 ${frameSize} · ${panelLayout} · 1 rem = ${rem} px · 底栏${footerStatus} · 横溢 ${overflow} px`;
  if (snapshots.at(-1) !== snapshot) {
    snapshots.push(snapshot);
    if (snapshots.length > 5) snapshots.shift();
    history.textContent = snapshots.join('\n\n');
  }
}

function scheduleMeasure() {
  if (pendingFrame !== undefined) return;
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = undefined;
    measure();
  });
}

window.addEventListener('resize', scheduleMeasure);
window.addEventListener('pageshow', scheduleMeasure);
window.addEventListener('orientationchange', scheduleMeasure);
screen.orientation?.addEventListener('change', scheduleMeasure);
viewport?.addEventListener('resize', scheduleMeasure);
viewport?.addEventListener('scroll', scheduleMeasure);
if ('ResizeObserver' in window) new ResizeObserver(scheduleMeasure).observe(shell);

document.querySelector('#probe-copy').addEventListener('click', async () => {
  measure();
  try {
    await navigator.clipboard.writeText(
      [location.href, mode.rule, report.textContent, history.textContent, navigator.userAgent].join(
        '\n\n',
      ),
    );
    feedback.textContent = '已复制';
  } catch {
    feedback.textContent = '请长按选中尺寸记录后复制。';
  }
});

measure();
