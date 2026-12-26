(() => {
  const box = document.querySelector('#film-player');
  if (!box || typeof box.showModal !== 'function') return;
  const video = box.querySelector('video');
  const links = document.querySelectorAll('a[data-trailer]');
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!video.src) video.src = link.href;
      box.showModal();
      video.play().catch(() => { /* The native controls remain available. */ });
    });
  }
  box.querySelector('button').addEventListener('click', () => box.close());
  box.addEventListener('click', event => { if (event.target === box) box.close(); });
  box.addEventListener('close', () => {
    video.pause();
    if (video.readyState) video.currentTime = 0;
  });
})();
