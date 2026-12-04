import { useEffect, useState } from 'react';
import { fetchPublic } from './api.js';

// Loads one of the signed-in customer's pages, and again when asked to retry.
export function useCustomerData(action, query) {
  const [state, setState] = useState({ key: '', data: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([action, query, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    const [name, params] = JSON.parse(key);
    fetchPublic(name, { query: params, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ key, data, error: '' }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ key, data: null, error: error.code ?? 'failed' }); });
    return () => controller.abort();
  }, [key]);

  const loading = state.key !== key;
  return { loading, data: loading ? null : state.data, error: loading ? '' : state.error, retry: () => setAttempt((value) => value + 1) };
}
