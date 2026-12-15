import { startApplication } from './features/app-shell/startup';

void startApplication(async () => {
  const { mountApplication } = await import('./main');
  await mountApplication();
});
