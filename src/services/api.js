const API_URL = import.meta.env.VITE_GOOGLE_API_URL;

let globalCache = null;
let fetchPromise = null;
let lastFetchTime = 0;
const CACHE_KEY = 'app_data_cache';
const CACHE_TIME_KEY = 'app_data_cache_time';

export const fetchAppData = async (forceRefresh = false) => {
  try {
    if (!globalCache) {
      try {
        const stored = sessionStorage.getItem(CACHE_KEY);
        const storedTime = sessionStorage.getItem(CACHE_TIME_KEY);
        if (stored && storedTime) {
          globalCache = JSON.parse(stored);
          lastFetchTime = parseInt(storedTime, 10);
        }
      } catch (e) {}
    }

    const now = Date.now();
    const isRecent = now - lastFetchTime < 10000;

    if (globalCache && (!forceRefresh || isRecent)) {
      return globalCache;
    }

    if (fetchPromise) {
      return fetchPromise;
    }

    fetchPromise = fetch(API_URL)
      .then(res => {
        if (!res.ok) throw new Error('Error en la conexión con la red');
        return res.json();
      })
      .then(result => {
        if (result.status === 'success') {
          globalCache = result.data;
          lastFetchTime = Date.now();
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(result.data));
            sessionStorage.setItem(CACHE_TIME_KEY, lastFetchTime.toString());
          } catch (e) {}
          return globalCache;
        } else {
          throw new Error(result.message || 'Error al obtener datos');
        }
      })
      .finally(() => {
        fetchPromise = null;
      });

    return fetchPromise;
  } catch (error) {
    console.error("Error fetching data:", error);
    throw error;
  }
};

export const executeAction = async (action, data) => {
  try {
    const payload = { action, ...data };
    
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8', 
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    
    if (result.status === 'success' || result.result === 'success' || result.result === 'updated' || result.result === 'deleted') {
      globalCache = null;
      lastFetchTime = 0;
      try {
        sessionStorage.removeItem(CACHE_KEY);
        sessionStorage.removeItem(CACHE_TIME_KEY);
      } catch (e) {}
      return result;
    } else {
      throw new Error(result.message || 'Error en la operación');
    }
  } catch (error) {
    console.error(`Error executing ${action}:`, error);
    throw error;
  }
};