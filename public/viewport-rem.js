const root = document.documentElement;
const portrait = { width: 390, height: 720, base: 100, rate: 8, min: 93.75, max: 106.25 };
const landscape = { width: 540, height: 390, base: 91, rate: 9, min: 87.5, max: 100 };
const phoneLandscape = { width: 540, height: 390, base: 82.5, rate: 12, min: 75, max: 87.5 };
const shortLandscape = matchMedia(
  '(orientation: landscape) and (max-width: 64rem) and (max-height: 31.25rem)',
);
let frame = 0;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function updateRem() {
  frame = 0;
  const width = root.clientWidth;
  const height = root.clientHeight;
  if (!width || !height) return;

  const landscapeReference = shortLandscape.matches ? phoneLandscape : landscape;
  const reference = width > height ? landscapeReference : portrait;
  const fit = Math.min(width / reference.width, height / reference.height);
  const percentage = clamp(
    reference.base + (fit - 1) * reference.rate,
    reference.min,
    reference.max,
  );

  const fontSize = `${Math.round(percentage * 100) / 100}%`;
  if (root.style.getPropertyValue('--viewport-rem') !== fontSize) {
    root.style.setProperty('--viewport-rem', fontSize);
  }
}

function scheduleRem() {
  if (!frame) frame = requestAnimationFrame(updateRem);
}

window.addEventListener('resize', scheduleRem, { passive: true });
window.addEventListener('pageshow', scheduleRem);
updateRem();
