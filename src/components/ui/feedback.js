import { showToast, showConfirmDialog } from 'vant';
export const notify = (message) => showToast({ message, position: 'top', duration: 2400 });
export const success = (message) => showToast({ message, position: 'top', duration: 1600 });
export async function confirmAction(title, message) {
  try {
    await showConfirmDialog({
      title,
      message,
      'aria-label': title,
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      confirmButtonColor: 'var(--accent)',
      className: 'app-confirm',
      transition: 'van-fade',
    });
    return true;
  } catch {
    return false;
  }
}
