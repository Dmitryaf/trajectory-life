<template>
  <span class="brand-mark" aria-hidden="true"></span>
</template>

<style scoped>
.brand-mark {
  display: inline-block;
  flex-shrink: 0;
  width: 43px;
  height: 43px;
  background: url('/favicon.svg') center / contain no-repeat;
  border-radius: 23%;
  box-shadow:
    0 3px 12px var(--brand-mark-shadow),
    0 0 0 2px var(--brand-mark-highlight-ring);
}
</style>
