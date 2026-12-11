export function initContentProtection() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  document.addEventListener('dragstart', (e) => {
    if (e.target && e.target.tagName === 'IMG') {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toUpperCase();
    const ctrlOrCmd = e.ctrlKey || e.metaKey;

    if (key === 'F12') {
      e.preventDefault();
      return;
    }

    if (ctrlOrCmd && e.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) {
      e.preventDefault();
      return;
    }

    if (ctrlOrCmd && e.altKey && ['I', 'J', 'C', 'U'].includes(key)) {
      e.preventDefault();
      return;
    }

    if (ctrlOrCmd && ['U', 'S'].includes(key)) {
      e.preventDefault();
    }
  });
}
