// Shows the slides of a slideshow in turn, and makes its buttons work. Without
// this script the slides scroll sideways.

const INTERVAL = 8000;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

for (const carousel of document.querySelectorAll('.carousel')) {
  const controls = carousel.querySelector('.carousel-controls');
  if (controls) start(carousel, controls); // none for a single slide
}

function start(carousel, controls) {
  const list = carousel.querySelector('.carousel-slides');
  const slides = [...list.children];
  const dots = [...controls.querySelectorAll('.carousel-dot')];
  const toggle = controls.querySelector('.carousel-toggle');
  const status = controls.querySelector('.carousel-status');
  let current = 0;
  let timer = null;
  let settling = null;

  /** Marks a slide as the one in view; links on the others can't get focus. */
  function mark(index) {
    current = index;
    slides.forEach((slide, i) => (slide.inert = i !== index));
    dots.forEach((dot, i) => (i === index ? dot.setAttribute('aria-current', 'true') : dot.removeAttribute('aria-current')));
  }

  function show(index) {
    const next = (index + slides.length) % slides.length;
    // From the last to the first it would run past all the others.
    const isFar = Math.abs(next - current) > 1;
    mark(next);
    list.scrollTo({
      left: next * list.clientWidth,
      behavior: reducedMotion.matches || isFar ? 'instant' : 'smooth',
    });
  }

  /** Only for a visitor's own choice: slides that change by themselves aren't announced. */
  function choose(index) {
    show(index);
    const alt = slides[current].querySelector('img')?.alt;
    const caption = slides[current].querySelector('div')?.textContent.trim();
    status.textContent = [`Slide ${current + 1} of ${slides.length}`, alt, caption].filter(Boolean).map((part) => part.replace(/\.$/, '')).join('. ');
    if (timer) play(); // a full turn for this slide
  }

  // Not while someone points at it, or uses it with the keyboard. The button to
  // play is an exception, because it has focus right after it was pressed.
  const isInUse = () =>
    document.hidden || carousel.matches(':hover') || !!carousel.querySelector(':focus-visible:not(.carousel-toggle)');

  function play() {
    clearInterval(timer);
    timer = setInterval(() => isInUse() || show(current + 1), INTERVAL);
    showState();
  }

  function pause() {
    clearInterval(timer);
    timer = null;
    showState();
  }

  function showState() {
    toggle.toggleAttribute('data-playing', !!timer);
    toggle.querySelector('span').textContent = timer ? 'Pause slideshow' : 'Play slideshow';
  }

  controls.querySelector('.carousel-previous').addEventListener('click', () => choose(current - 1));
  controls.querySelector('.carousel-next').addEventListener('click', () => choose(current + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => choose(index)));
  toggle.addEventListener('click', () => (timer ? pause() : play()));
  reducedMotion.addEventListener('change', () => reducedMotion.matches && pause());

  // Swiping: once it stops, see which slide that left in view.
  list.addEventListener('scroll', () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      const index = Math.round(list.scrollLeft / list.clientWidth);
      if (slides[index] && index !== current) mark(index);
    }, 150);
  });
  // The slides change width with the window.
  new ResizeObserver(() => list.scrollTo({ left: current * list.clientWidth, behavior: 'instant' })).observe(list);

  controls.hidden = false;
  carousel.toggleAttribute('data-ready', true);
  list.tabIndex = -1; // the buttons do what the arrow keys would
  mark(0);
  if (reducedMotion.matches) pause();
  else play();
}
