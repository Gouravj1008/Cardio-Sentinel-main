const configuredApiBaseUrl = String(
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredApiBaseUrl.endsWith("/api")
  ? configuredApiBaseUrl
  : `${configuredApiBaseUrl}/api`;
export const BACKEND_BASE_URL = API_BASE_URL.replace(/\/api$/, "");
export const SOCKET_BASE_URL = String(
  import.meta.env.VITE_SOCKET_URL || BACKEND_BASE_URL
).replace(/\/+$/, "");

export const resolveBackendUrl = (value) => {
  if (!value || !String(value).startsWith("/")) return value;
  return `${BACKEND_BASE_URL}${value}`;
};
