import { onBeforeUnmount, onMounted } from 'vue';

// Mobile keyboards can resize the visual viewport without changing CSS viewport units.
export function useViewport() {
  let frame;
  function update() {
    const viewport = window.visualViewport;
    if (viewport && viewport.scale !== 1) return;
    const height = viewport?.height ?? window.innerHeight;
    const bottom = Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
    document.documentElement.style.setProperty('--app-height', `${height}px`);
    document.documentElement.style.setProperty('--viewport-bottom', `${bottom}px`);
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
    document.documentElement.style.removeProperty('--app-height');
    document.documentElement.style.removeProperty('--viewport-bottom');
  });
}
