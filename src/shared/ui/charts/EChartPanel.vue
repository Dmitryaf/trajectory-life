<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import type { ECharts, EChartsCoreOption } from 'echarts/core';

const props = withDefaults(
  defineProps<{
    option: EChartsCoreOption;
    height?: number;
    ariaLabel?: string;
    description: string;
  }>(),
  {
    height: 300,
    ariaLabel: 'График',
  },
);

const emit = defineEmits<{ point: [number] }>();
const chartEl = ref<HTMLDivElement>();
const unavailable = ref(false);
const descriptionId = `chart-description-${useId()}`;
let chart: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;
let theme: MediaQueryList | undefined;
let motion: MediaQueryList | undefined;

function properties(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function themed(option: EChartsCoreOption, element: HTMLElement): EChartsCoreOption {
  const styles = getComputedStyle(element);
  if (styles.colorScheme !== 'dark') {
    return option;
  }
  const text = styles.getPropertyValue('--text').trim();
  const muted = styles.getPropertyValue('--muted').trim();
  const line = styles.getPropertyValue('--line').trim();
  const surface = styles.getPropertyValue('--surface').trim();
  function axis(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map(axis);
    }
    const source = properties(value);
    const axisLine = properties(source.axisLine);
    const splitLine = properties(source.splitLine);
    return {
      ...source,
      axisLabel: { ...properties(source.axisLabel), color: muted },
      axisLine: { ...axisLine, lineStyle: { ...properties(axisLine.lineStyle), color: line } },
      splitLine: { ...splitLine, lineStyle: { ...properties(splitLine.lineStyle), color: line } },
    };
  }
  return {
    ...option,
    textStyle: { ...properties(option.textStyle), color: text },
    ...(option.xAxis ? { xAxis: axis(option.xAxis) } : {}),
    ...(option.yAxis ? { yAxis: axis(option.yAxis) } : {}),
    ...(option.tooltip
      ? { tooltip: { ...properties(option.tooltip), backgroundColor: surface, borderColor: line, textStyle: { color: text } } }
      : {}),
  };
}

function render() {
  if (!chart || !chartEl.value) {
    return;
  }
  chart.setOption(
    {
      ...themed(props.option, chartEl.value),
      animation: !motion?.matches && props.option.animation !== false,
      animationDuration: 240,
      animationDurationUpdate: 200,
    },
    true,
  );
}

function resize() {
  chart?.resize();
}

onMounted(async () => {
  try {
    const engine = await import('./engine');
    await nextTick();
    if (!chartEl.value) {
      return;
    }
    chart = engine.init(chartEl.value, null, { renderer: 'canvas' });
    chart.getZr().on('click', ({ offsetX, offsetY }) => {
      const point = [offsetX, offsetY];
      if (!chart?.containPixel({ gridIndex: 0 }, point)) {
        return;
      }
      const value = chart.convertFromPixel({ seriesIndex: 0 }, point);
      if (Array.isArray(value) && Number.isInteger(value[0])) {
        emit('point', value[0]);
      }
    });
    theme = window.matchMedia('(prefers-color-scheme: dark)');
    motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    theme.addEventListener('change', render);
    motion.addEventListener('change', render);
    render();
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(chartEl.value);
  } catch {
    unavailable.value = true;
  }
});

watch(() => props.option, render, { deep: true });
watch(
  () => props.height,
  () => nextTick(resize),
);

onBeforeUnmount(() => {
  theme?.removeEventListener('change', render);
  motion?.removeEventListener('change', render);
  resizeObserver?.disconnect();
  chart?.dispose();
});
</script>

<template>
  <div
    v-if="!unavailable"
    ref="chartEl"
    class="echart-panel"
    :style="{ height: `${height}px` }"
    role="img"
    :aria-label="ariaLabel"
    :aria-describedby="descriptionId"
  ></div>
  <p v-if="unavailable" class="chart-unavailable" role="status">График не загрузился. Обновите страницу, когда появится сеть.</p>
  <p :id="descriptionId" :class="{ 'visually-hidden': !unavailable }">{{ description }}</p>
</template>

<style scoped>
.echart-panel {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  min-height: 240px;
  overflow: hidden;
  border: 1px solid var(--chart-panel-border);
  border-radius: 18px;
  background: linear-gradient(180deg, var(--surface), var(--chart-panel-gradient));
  box-shadow:
    inset 0 1px 0 var(--chart-panel-highlight),
    0 8px 20px var(--chart-panel-shadow);
}
.chart-unavailable {
  font-weight: 700;
}
</style>
