import axios from "axios";

const normalizeBaseUrl = (raw) => {
  const value = String(raw || "").trim();
  if (!value) return "http://localhost:5000/api";

  // If someone sets `VITE_API_BASE_URL=http://localhost:5000`, append `/api`.
  if (!value.includes("/api")) {
    const withSlash = value.endsWith("/") ? value.slice(0, -1) : value;
    return `${withSlash}/api`;
  }

  // If someone sets `.../api/` or `.../api`, normalize to no trailing slash.
  return value.endsWith("/") ? value.slice(0, -1) : value;
};

const api = axios.create({
  baseURL: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
