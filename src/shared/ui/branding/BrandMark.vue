<template>
  <svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="var(--brand-deep)" />
    <circle cx="30" cy="16" r="6" fill="var(--brand-mark-highlight)" />
    <g fill="none" stroke="var(--mint)" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 26 C10 24 11 19 16 17 Q22 17 26 23 L31 26 Q35 22 42 21" stroke-width="1.5" />
      <path d="M8 29 C16 27 19 23 25 25 S36 29 41 26 M10 32 L36 32 M14 35 L30 35 M19 38 L24 38" stroke-width="1.2" />
    </g>
    <path d="M11 14 Q13 12 16 14 Q17 11 20 11" stroke="var(--brand-mark-highlight)" stroke-width="1.25" fill="none" />
  </svg>
</template>

<style scoped>
.brand-mark {
  width: 43px;
  height: 43px;
  border-radius: 50%;
  box-shadow:
    0 3px 12px var(--brand-mark-shadow),
    0 0 0 2px var(--brand-mark-highlight-ring);
}
</style>
