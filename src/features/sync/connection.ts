import type { InjectionKey, Ref } from 'vue';

export const cloudConnection: InjectionKey<{
  online: Readonly<Ref<boolean>>;
  checking: Readonly<Ref<boolean>>;
  retry: () => void;
}> = Symbol('cloudConnection');
