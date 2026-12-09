/**
 * Motion primitive: any element with `data-reveal` fades/slides in when it
 * scrolls into view. Siblings entering together are staggered.
 *
 *   <li data-reveal>…</li>                 slide up 200px (default)
 *   <h2 data-reveal="down">…</h2>          slide down 50px
 *   <div data-reveal="drop">…</div>        large drop-in (case-study panel)
 *
 * Respects prefers-reduced-motion.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const presets: Record<string, gsap.TweenVars> = {
  up: { y: 200, opacity: 0 },
  down: { y: -50, opacity: 0, ease: 'none' },
  drop: { y: -320, duration: 1.5, ease: 'power4.out' },
};

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const els = gsap.utils.toArray<HTMLElement>('[data-reveal]');
  for (const preset of Object.keys(presets)) {
    const group = els.filter((el) => (el.dataset.reveal || 'up') === preset);
    if (!group.length) continue;
    gsap.set(group, presets[preset]);
    ScrollTrigger.batch(group, {
      start: 'top 95%',
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, { y: 0, opacity: 1, duration: 1, stagger: 0.25, ease: 'power2.out', ...pick(presets[preset]) }),
    });
  }
}

function pick(v: gsap.TweenVars) {
  const out: gsap.TweenVars = {};
  if (v.duration) out.duration = v.duration;
  if (v.ease) out.ease = v.ease;
  return out;
}
