export const projectConfig: Record<string, string>;
export function validateFirebaseConfig(config: unknown): Record<string, string>;
export function firebaseAuthErrorMessage(error: { code?: string }): string;
export function firebaseSyncErrorMessage(error: { code?: string; message?: string }): string;
export function createSubscriptions(): {
  stop(key: string): void;
  replace(key: string, subscribe: () => () => void): void;
  clear(): void;
};