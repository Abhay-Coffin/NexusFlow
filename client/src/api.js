
import axios from "axios";

export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",
  timeout: 10000,
  withCredentials: true
});

export const get = async (url, config) =>
  (await api.get(url, config)).data;

export const post = async (url, data, config) =>
  (await api.post(url, data, config)).data;

export const patch = async (url, data) =>
  (await api.patch(url, data)).data;

export const del = async (url) =>
  (await api.delete(url)).data;
