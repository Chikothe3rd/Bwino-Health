/**
 * API Configuration
 * -----------------
 * Centralized API base URL to avoid hardcoding throughout the app.
 */

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/auth/login`,
    REGISTER: `${API_BASE_URL}/auth/register`,
  },
  // Add more endpoints as needed
};
