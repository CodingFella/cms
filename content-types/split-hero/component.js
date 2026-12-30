// Plays silent background videos, unless the visitor turned off motion, and lets
// them pause it. Without this script the photo behind the video stays.
// For each button of the partial shared/video-toggle, in any content type.

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

for (const button of document.querySelectorAll('.video-toggle')) {
  const video = button.parentElement.querySelector('video');

  // Browsers may refuse to play, e.g. to save power. Then the button still works.
  const play = () => video.play().catch(() => {});
  const showState = () => {
    button.toggleAttribute('data-playing', !video.paused);
    button.querySelector('span').textContent = video.paused ? 'Play video' : 'Pause video';
  };

  video.addEventListener('play', showState);
  video.addEventListener('pause', showState);
  // The file is gone: back to the photo.
  video.addEventListener('error', () => {
    video.remove();
    button.remove();
  });
  button.addEventListener('click', () => (video.paused ? play() : video.pause()));
  reducedMotion.addEventListener('change', () => reducedMotion.matches && video.pause());

  button.hidden = false;
  if (!reducedMotion.matches) play();
}
