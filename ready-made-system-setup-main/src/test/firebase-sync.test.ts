import { describe, expect, it, vi } from "vitest";
import { createSubscriptions, firebaseAuthErrorMessage, firebaseSyncErrorMessage, projectConfig, validateFirebaseConfig } from "../../public/firebase-sync.js";

describe("Firebase integration", () => {
  it("keeps the uploaded Firebase project", () => {
    expect(projectConfig['projectId']).toBe("one-piece-rpg-8dbd2");
    expect(projectConfig['messagingSenderId']).toBe("867712919066");
  });
  it("rejects the uploaded placeholder credentials", () => {
    expect(() => validateFirebaseConfig({ ...projectConfig, apiKey: "SUA_API_KEY_AQUI", appId: "SEU_APP_ID_AQUI" })).toThrow();
    expect(() => validateFirebaseConfig({ projectId: projectConfig['projectId'] })).toThrow();
  });
  it("accepts a complete configuration", () => {
    const config = { ...projectConfig, apiKey: "test-key", appId: "test-app" };
    expect(validateFirebaseConfig(config)).toBe(config);
  });
  it("identifies an unconfigured Firebase authentication service", () => {
    expect(firebaseAuthErrorMessage({ code: "auth/configuration-not-found" })).toContain("Authentication → Começar → Método de login");
  });
  it("distinguishes a disabled sign-in provider", () => {
    expect(firebaseAuthErrorMessage({ code: "auth/operation-not-allowed" })).toContain("método de acesso está desativado");
  });
  it("unsubscribes the previous campaign before replacing it", () => {
    const subscriptions = createSubscriptions();
    const first = vi.fn();
    const second = vi.fn();
    subscriptions.replace("ship", () => first);
    subscriptions.replace("ship", () => second);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    subscriptions.clear();
    expect(second).toHaveBeenCalledTimes(1);
  });
});