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
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export const getProducts = () => api('/api/products');
export const getProduct = (productId) => api(`/api/products/${productId}`);
export const getMyProducts = () => api('/api/products/mine');
export const getDemands = () => api('/api/demands');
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
export const createPurchaseOrder = (order) =>
  api('/api/orders', { method: 'POST', body: JSON.stringify(order) });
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
