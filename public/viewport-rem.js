const root = document.documentElement;
const compactLandscape = matchMedia(
  '(orientation: landscape) and (max-width: 64rem) and (max-height: 31.25rem)',
);
const widePortrait = matchMedia('(orientation: portrait) and (min-width: 48rem)');
// Match the fallback CSS curves at the reference default while preserving user font settings.
const referenceFontSize = 16;
let frame = 0;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function updateRem() {
  frame = 0;
  let percentage = 100;
  if (compactLandscape.matches) {
    percentage = clamp(80 + (root.clientHeight * 0.45) / referenceFontSize, 87.5, 93.75);
  } else if (widePortrait.matches) {
    percentage = clamp(94 + (root.clientWidth * 0.18) / referenceFontSize, 100, 106.25);
  }

  const fontSize = `${percentage}%`;
  if (root.style.getPropertyValue('--viewport-rem') !== fontSize) {
    root.style.setProperty('--viewport-rem', fontSize);
  }
}

function scheduleRem() {
  if (!frame) frame = requestAnimationFrame(updateRem);
}

window.addEventListener('resize', scheduleRem, { passive: true });
window.addEventListener('pageshow', scheduleRem);
compactLandscape.addEventListener?.('change', scheduleRem);
widePortrait.addEventListener?.('change', scheduleRem);
updateRem();
