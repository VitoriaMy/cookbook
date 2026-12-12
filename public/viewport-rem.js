const root = document.documentElement;
const visibleViewport = window.visualViewport;
const portrait = { width: 390, height: 720, base: 100, rate: 8, min: 93.75, max: 106.25 };
const landscape = { width: 540, height: 390, base: 91, rate: 9, min: 87.5, max: 100 };
const compactLandscape = { edge: 320, base: 70, rate: 0.1, min: 65, max: 83.75 };
const compactEdge = 480;
const regularEdge = 700;
let frame = 0;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fittedPercentage(width, height, reference) {
  const fit = Math.min(width / reference.width, height / reference.height);
  return clamp(reference.base + (fit - 1) * reference.rate, reference.min, reference.max);
}

function viewportPercentage(width, height) {
  if (width <= height) return fittedPercentage(width, height, portrait);

  const visibleHeight =
    visibleViewport?.height > 0 && Math.abs(visibleViewport.scale - 1) < 0.01
      ? visibleViewport.height
      : height;
  const shortEdge = Math.min(width, height, visibleHeight);
  const compact = clamp(
    compactLandscape.base + (shortEdge - compactLandscape.edge) * compactLandscape.rate,
    compactLandscape.min,
    compactLandscape.max,
  );
  const regular = fittedPercentage(width, height, landscape);
  const progress = clamp((shortEdge - compactEdge) / (regularEdge - compactEdge), 0, 1);
  return compact + (regular - compact) * progress;
}

function updateRem() {
  frame = 0;
  const width = root.clientWidth;
  const height = root.clientHeight;
  if (!width || !height) return;

  const percentage = viewportPercentage(width, height);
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
visibleViewport?.addEventListener('resize', scheduleRem, { passive: true });
updateRem();
