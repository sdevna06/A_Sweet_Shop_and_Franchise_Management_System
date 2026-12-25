import axios from "axios";

export const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({ baseURL: API });

// Attach the login token to every request
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the token expires mid-session, tell the app so it can send the person back to login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.error || "";
    const isLoginCall = error.config?.url?.includes("/login");
    if (!isLoginCall && (status === 401 || (status === 403 && /token/i.test(message)))) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  },
);

// Turns any failed request into a sentence we can show
export function errorText(error, fallback = "Something went wrong. Please try again.") {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === "ERR_NETWORK" || !error?.response) {
    return "Could not reach the server. Check that the backend is running on port 5000.";
  }
  return fallback;
}

export default api;
