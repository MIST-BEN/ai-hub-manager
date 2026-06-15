import type { AiHubApi } from '../../preload';

declare global {
  interface Window {
    aiHub: AiHubApi;
  }
}

export {};
