import { onBeforeUnmount, watch } from 'vue';
import type { Router } from 'vue-router';

// Measure both links on the incoming page so the gesture also works with Back and reflowed labels.
export function usePageTurn(router: Router, primaryPath: (path: string) => string | undefined) {
  let animations: Animation[] = [];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function stop() {
    for (const animation of animations) {
      animation.cancel();
    }
    animations = [];
  }

  document.addEventListener('visibilitychange', stop);
  reduced.addEventListener('change', stop);
  onBeforeUnmount(() => {
    stop();
    document.removeEventListener('visibilitychange', stop);
    reduced.removeEventListener('change', stop);
  });

  watch(
    () => router.currentRoute.value.path,
    (to, from) => {
      stop();
      if (reduced.matches || document.hidden) {
        return;
      }
      const withinJournal = primaryPath(from) === '/more' && primaryPath(to) === '/more';
      const before = withinJournal ? from : primaryPath(from);
      const after = withinJournal ? to : primaryPath(to);
      if (!before || !after || before === after) {
        return;
      }
      const marks = Array.from(
        document.querySelectorAll<HTMLElement>(withinJournal ? '.archive-navigation [data-bookmark]' : '.bottom-nav [data-bookmark]'),
      );
      const previous = marks.find((el) => el.dataset.bookmark === before);
      const current = marks.find((el) => el.dataset.bookmark === after);
      if (!previous || !current?.animate) {
        return;
      }
      const start = previous.getBoundingClientRect();
      const end = current.getBoundingClientRect();
      if (!start.width || !end.width) {
        return;
      }
      const distance = start.x - end.x;
      const timing = { duration: 340, easing: 'cubic-bezier(.16,.76,.22,1)' };
      animations.push(
        current.animate([{ transform: `translateX(${distance}px) scaleX(${start.width / end.width})` }, { transform: 'none' }], timing),
      );
      const heading = current.closest('.page')?.querySelector('h1');
      if (heading) {
        const side = Math.sign(distance);
        animations.push(
          heading.animate(
            [
              { transform: `perspective(800px) translateX(${-side * 12}px) rotateY(${side * 5}deg)`, opacity: 0.65 },
              { transform: 'none', opacity: 1 },
            ],
            timing,
          ),
        );
      }
      const running = animations;
      void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
        if (animations === running) {
          animations = [];
        }
      });
    },
    { flush: 'post' },
  );
}
