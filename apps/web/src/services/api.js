const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export async function api(path, options = {}) {
  const token = localStorage.getItem('fasalsync_token');

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token && data.error === 'Invalid or expired token') {
      window.dispatchEvent(new Event('fasalsync:auth-expired'));
    }
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export const getProducts = () => api('/api/products');
export const getProduct = (productId) => api(`/api/products/${productId}`);
export const getMyProducts = () => api('/api/products/mine');
export const getDemands = () => api('/api/demands');
export const getDemandRecommendations = () => api('/api/recommendations/demands');
export const getFarmerRecommendations = () => api('/api/recommendations/farmers');
export const getWeatherForecast = (location) => api(`/api/intelligence/weather?${new URLSearchParams({ location })}`);
export const getMandiPrices = (filters) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return api(`/api/intelligence/mandi-prices?${params}`);
};
export const getBuyerProductRecommendations = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const query = params.toString();
  return api(`/api/recommendations/products${query ? `?${query}` : ''}`);
};
export const sendAssistantMessage = (message) =>
  api('/api/assistant/chat', {
    method: 'POST',
    body: JSON.stringify(message),
  });

export async function sendPreAuthOnboardingMessage(message) {
  const response = await fetch(`${API_URL}/api/assistant/onboarding-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Onboarding help is temporarily unavailable.');
  return data;
}
export const getMyDemands = () => api('/api/demands/mine');
export const cancelMyDemand = (demandId) =>
  api(`/api/demands/${demandId}`, { method: 'DELETE' });

export const getDemandOffers = (demandId) =>
  api(`/api/demands/${demandId}/offers`);

export const createDemandOffer = (demandId, offer) =>
  api(`/api/demands/${demandId}/offers`, {
    method: 'POST',
    body: JSON.stringify(offer),
  });

export const acceptDemandOffer = (offerId) =>
  api(`/api/demands/offers/${offerId}/accept`, {
    method: 'POST',
  });

export const getMyTransactions = () => api('/api/transactions/mine');
export const getMyPurchaseOrders = () => api('/api/orders/mine');
export const createPurchaseOrder = (order, idempotencyKey) =>
  api('/api/orders', {
    method: 'POST',
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    body: JSON.stringify(order),
  });
export const updatePurchaseOrderItemStatus = (itemId, status) =>
  api(`/api/orders/items/${itemId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
export const createPurchaseItemReview = (itemId, review) =>
  api(`/api/orders/items/${itemId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(review),
  });
export const updatePurchaseDeliveryStatus = (itemId, status, note) =>
  api(`/api/orders/items/${itemId}/delivery`, {
    method: 'PATCH',
    body: JSON.stringify({ status, ...(note ? { note } : {}) }),
  });
export const getNotifications = () => api('/api/notifications');
export const markNotificationRead = (notificationId) =>
  api(`/api/notifications/${notificationId}/read`, { method: 'PATCH' });

export const updateProduct = (productId, product) =>
  api(`/api/products/${productId}`, {
    method: 'PUT',
    body: JSON.stringify(product),
  });

export const updateProductStatus = (productId, status) =>
  api(`/api/products/${productId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
