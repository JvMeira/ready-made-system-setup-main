export const projectConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.appspot.com",
  messagingSenderId: "867712919066",
};

export function validateFirebaseConfig(config) {
  for (const key of ["apiKey", "appId", "projectId", "authDomain"]) {
    if (typeof config?.[key] !== "string" || !config[key].trim() || /_AQUI|^\.\.\.$/.test(config[key])) {
      throw new Error("Preencha apiKey, appId, projectId e authDomain com os valores do console Firebase.");
    }
  }
  return config;
}

export function firebaseAuthErrorMessage(error) {
  switch (error?.code) {
    case "auth/configuration-not-found":
      return "O cadastro ainda não está configurado no Firebase. No projeto one-piece-rpg-8dbd2, abra Authentication → Começar → Método de login e ative E-mail/senha.";
    case "auth/operation-not-allowed":
      return "Este método de acesso está desativado. Ative E-mail/senha ou Google em Firebase → Authentication → Método de login.";
    case "auth/invalid-email":
      return "Digite um e-mail válido.";
    case "auth/missing-password":
      return "Digite sua senha.";
    case "auth/weak-password":
      return "A senha não atende aos requisitos do Firebase. Use pelo menos 6 caracteres e confira a política de senhas do projeto.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Use Entrar.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Não foi possível entrar. Confira seu e-mail e sua senha.";
    case "auth/unauthorized-domain":
      return "Este endereço não está autorizado. Adicione o domínio do aplicativo em Firebase → Authentication → Configurações → Domínios autorizados.";
    case "auth/network-request-failed":
      return "Não foi possível conectar ao Firebase. Confira sua conexão e tente novamente.";
    case "auth/too-many-requests":
      return "Muitas tentativas de acesso. Aguarde um pouco e tente novamente.";
    case "auth/popup-closed-by-user":
      return "O acesso com Google foi cancelado. Tente novamente quando quiser.";
    default:
      return "Não foi possível acessar sua conta. Tente novamente. Código: " + (error?.code || "erro desconhecido") + ".";
  }
}

export function firebaseSyncErrorMessage(error) {
  const code = error?.code || "";
  const detail = error?.message || "";
  if (code === "not-found" || /database \(default\) does not exist/i.test(detail)) {
    return "O banco de dados ainda não foi criado. No console do Firebase, abra Firestore Database → Criar banco de dados e conclua a configuração.";
  }
  if (code.startsWith("auth/")) return firebaseAuthErrorMessage(error);
  switch (code) {
    case "cloud/timeout":
      return "A nuvem não respondeu. Verifique se o Firestore Database foi criado e tente salvar novamente.";
    case "permission-denied":
      return "O banco recusou o salvamento. As regras do Firestore precisam permitir que esta conta grave a própria ficha e a campanha.";
    case "unauthenticated":
      return "Entre na sua conta novamente antes de salvar na nuvem.";
    case "unavailable":
      return "A nuvem está indisponível no momento. Confira sua conexão e tente novamente.";
    default:
      return "Não foi possível sincronizar: " + (detail || "tente novamente.");
  }
}

export function createSubscriptions() {
  const listeners = new Map();
  return {
    stop(key) {
      listeners.get(key)?.();
      listeners.delete(key);
    },
    replace(key, subscribe) {
      this.stop(key);
      listeners.set(key, subscribe());
    },
    clear() {
      for (const unsubscribe of listeners.values()) unsubscribe();
      listeners.clear();
    },
  };
}