import axios from "axios";

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || "/api").trim().replace(/\/+$/, "");
  if (raw === "/api" || raw.endsWith("/api")) {
    return raw;
  }
  return `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  if (error?.response?.data?.detail) {
    return error.response.data.detail;
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export const healthApi = {
  check: async () => {
    const { data } = await api.get("/health");
    return data;
  },
};

export const dashboardApi = {
  getStats: async () => {
    const { data } = await api.get("/dashboard");
    return data;
  },
};

export const documentsApi = {
  list: async () => {
    const { data } = await api.get("/documents");
    return data;
  },
  get: async (documentId) => {
    const { data } = await api.get(`/documents/${documentId}`);
    return data;
  },
  upload: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await api.post("/documents/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress,
    });
    return data;
  },
  remove: async (documentId) => {
    const { data } = await api.delete(`/documents/${documentId}`);
    return data;
  },
};

export const chatApi = {
  ask: async (payload) => {
    const { data } = await api.post("/chat", payload);
    return data;
  },
  listConversations: async () => {
    const { data } = await api.get("/chat/conversations");
    return data;
  },
  getConversation: async (conversationId) => {
    const { data } = await api.get(`/chat/conversations/${conversationId}`);
    return data;
  },
  deleteConversation: async (conversationId) => {
    const { data } = await api.delete(`/chat/conversations/${conversationId}`);
    return data;
  },
};

export const searchApi = {
  query: async (payload) => {
    const { data } = await api.post("/search", payload);
    return data;
  },
};

export const summariesApi = {
  get: async (documentId) => {
    const { data } = await api.get(`/summaries/${documentId}`);
    return data;
  },
  generate: async (documentId, regenerate = false) => {
    const { data } = await api.post(`/summaries/${documentId}`, { regenerate });
    return data;
  },
};

export default api;
