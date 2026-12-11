import { onBeforeUnmount, onMounted } from 'vue';

// Embedded browsers and keyboards can change the visible area without resizing the layout viewport.
export function useViewport() {
  let frame;
  function update() {
    const viewport = window.visualViewport;
    if (viewport && viewport.scale !== 1) return;
    const width = Math.min(window.innerWidth, viewport?.width ?? window.innerWidth);
    const height = viewport?.height ?? window.innerHeight;
    const left = viewport?.offsetLeft ?? 0;
    const right = Math.max(0, window.innerWidth - width - left);
    const bottom = Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
    const style = document.documentElement.style;
    style.setProperty('--app-width', `${width}px`);
    style.setProperty('--app-height', `${height}px`);
    style.setProperty('--viewport-left', `${left}px`);
    style.setProperty('--viewport-right', `${right}px`);
    style.setProperty('--viewport-bottom', `${bottom}px`);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }
  onMounted(() => {
    update();
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
  });
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('scroll', schedule);
    const style = document.documentElement.style;
    for (const property of [
      '--app-width',
      '--app-height',
      '--viewport-left',
      '--viewport-right',
      '--viewport-bottom',
    ]) {
      style.removeProperty(property);
    }
  });
}
