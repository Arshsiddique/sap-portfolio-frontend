// src/api/index.js

const BASE_URL = "";

const handleResponse = async (res) => {
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data;
};

// Helper function to get auth token from localStorage
const getAuthToken = () => {
  try {
    const user = localStorage.getItem("user");
    if (user) {
      const userData = JSON.parse(user);
      return userData.access_token;
    }
  } catch (e) {
    console.error("Error getting auth token:", e);
  }
  return null;
};

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = getAuthToken();
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

// ── Algo APIs ─────────────────────────────────
export const createAlgo = (algoid) =>
  fetch(`${BASE_URL}/algo/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ algoid }),
  }).then(handleResponse);

export const deleteAlgo = (algoid) =>
  fetch(`${BASE_URL}/algo/${encodeURIComponent(algoid)}/delete`, {
    method: "DELETE",
  }).then(handleResponse);

export const listAlgos = () =>
  fetch(`${BASE_URL}/algos`).then(handleResponse);

export const updateAlgo = (algoid, data) =>
  fetch(`${BASE_URL}/algos/${encodeURIComponent(algoid)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(handleResponse);

export const searchAlgo = (name) => {
  const q = encodeURIComponent(name || "");
  return fetch(`${BASE_URL}/algos/search?q=${q}`).then(handleResponse);
};

// ── Symbol APIs ───────────────────────────────
export const addSymbol = (algoid, data) =>
  fetch(`${BASE_URL}/algo/symbol/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ algoid, ...data }),
  }).then(handleResponse);

export const listSymbols = (algoid) =>
  fetch(`${BASE_URL}/algo/${encodeURIComponent(algoid)}/symbols`).then(
    handleResponse
  );

// Portfolio history
export const getPortfolioHistory = (algoid) =>
  fetch(`${BASE_URL}/algos/${encodeURIComponent(algoid)}/portfolio-history`).then(
    handleResponse
  );

export const deleteSymbol = (algoid, symbolName) =>
  fetch(
    `${BASE_URL}/algo/${encodeURIComponent(algoid)}/symbol/${encodeURIComponent(
      symbolName
    )}`,
    { method: "DELETE" }
  ).then(handleResponse);

export const updateSymbol = (algoid, data) =>
  fetch(`${BASE_URL}/algos/${encodeURIComponent(algoid)}/symbols`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(handleResponse);

// ── Submit Portfolio (placeholder URL – baad me replace karo) ──
const SUBMIT_PORTFOLIO_URL = "/api/portfolio/submit"; // exact URL baad me doge

export const submitPortfolio = (body) =>
  fetch(`${BASE_URL}${SUBMIT_PORTFOLIO_URL}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(handleResponse);

// ── Authentication APIs ───────────────────────────────

// Register new user
export const register = (name, email, password) =>
  fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  }).then(handleResponse);

// Login user
export const login = (email, password) =>
  fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).then(handleResponse);

// Logout user (blacklists token)
export const logout = () => {
  const token = getAuthToken();
  return fetch(`${BASE_URL}/auth/logout`, {
    method: "POST",
    headers: {
      "Authorization": token ? `Bearer ${token}` : "",
    },
  }).then(handleResponse);
};

// Get current logged-in user information
export const getCurrentUser = () =>
  fetch(`${BASE_URL}/auth/me`, {
    method: "GET",
    headers: getAuthHeaders(),
  }).then(handleResponse);

// Cleanup expired tokens from blacklist (admin endpoint)
export const cleanupExpiredTokens = () =>
  fetch(`${BASE_URL}/auth/cleanup-tokens`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  }).then(handleResponse);