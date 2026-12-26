import type { Component } from 'vue';
import { toast } from 'vue-sonner';
import { reportClientError } from './errorMonitoring';

const toastOptions = {
  duration: 3500,
};

export function notifySaved(message = 'Сохранено', icon?: Component) {
  toast.success(message, icon ? { ...toastOptions, icon } : toastOptions);
}

export function notifyInfo(message: string) {
  toast.info(message, toastOptions);
}

export function notifyWarning(message: string) {
  toast.warning(message, { ...toastOptions, duration: 5500 });
}

export function notifyError(message = 'Действие не выполнено') {
  toast.error(message, { ...toastOptions, duration: 7000 });
}

export function notifyUnknownError(error: unknown, fallback = 'Действие не выполнено') {
  reportClientError('ACTION_FAILED');
  notifyError(error instanceof Error ? error.message : fallback);
}
