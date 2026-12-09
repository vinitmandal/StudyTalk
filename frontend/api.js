export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
const SESSION_KEY = "studytalk.session";
const ADMIN_SESSION_KEY = "studytalk.admin-session";

export function getSession() {
  const rawSession = sessionStorage.getItem(SESSION_KEY);
  if (!rawSession) return null;

  try {
    const session = JSON.parse(rawSession);
    if (!session.accessToken || !session.expiresAt || session.expiresAt <= Date.now()) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(response) {
  const session = {
    accessToken: response.accessToken,
    expiresAt: Date.now() + response.expiresInSeconds * 1000,
    student: response.student,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function getAdminSession() {
  const rawSession = sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (!rawSession) return null;

  try {
    const session = JSON.parse(rawSession);
    if (!session.accessToken || !session.expiresAt || session.expiresAt <= Date.now()) {
      clearAdminSession();
      return null;
    }
    return session;
  } catch {
    clearAdminSession();
    return null;
  }
}

export function saveAdminSession(response) {
  const session = {
    accessToken: response.accessToken,
    expiresAt: Date.now() + response.expiresInSeconds * 1000,
    admin: response.admin,
  };
  sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearAdminSession() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

async function request(path, { session, onSessionExpired, ...options } = {}) {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (session?.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach the StudyTalk API at ${API_BASE_URL}. Start the backend with the local profile, then try again.`);
    }
    throw error;
  }
  const responseText = response.status === 204 ? "" : await response.text();
  let payload = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      if (response.ok) throw new Error("The StudyTalk API returned an invalid response.");
      payload = { message: responseText };
    }
  }
  if (response.status === 401 && session?.accessToken) {
    onSessionExpired?.();
  }
  if (!response.ok) {
    const fieldErrors = payload?.fields ? Object.values(payload.fields).join(" ") : "";
    throw new Error(fieldErrors || payload?.message || `Request failed (${response.status}).`);
  }
  return payload;
}

export function apiRequest(path, options = {}) {
  return request(path, {
    ...options,
    onSessionExpired: () => {
      clearSession();
      window.dispatchEvent(new Event("studytalk:session-expired"));
    },
  });
}

export function adminApiRequest(path, options = {}) {
  return request(path, {
    ...options,
    onSessionExpired: () => {
      clearAdminSession();
      window.dispatchEvent(new Event("studytalk:admin-session-expired"));
    },
  });
}

export async function apiBlob(path, { session, ...options } = {}) {
  const headers = new Headers(options.headers);
  if (session?.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach the StudyTalk API at ${API_BASE_URL}. Start the backend with the local profile, then try again.`);
    }
    throw error;
  }
  if (response.status === 401 && session?.accessToken) {
    clearSession();
    window.dispatchEvent(new Event("studytalk:session-expired"));
  }
  if (!response.ok) {
    const responseText = await response.text();
    let message = `Request failed (${response.status}).`;
    try {
      message = JSON.parse(responseText).message || message;
    } catch {
      if (responseText) message = responseText;
    }
    throw new Error(message);
  }
  return response.blob();
}

export async function authenticate(mode, form) {
  return apiRequest(`/api/auth/${mode}`, {
    method: "POST",
    body: JSON.stringify(form),
  });
}
