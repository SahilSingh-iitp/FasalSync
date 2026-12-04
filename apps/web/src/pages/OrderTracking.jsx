import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  getMyPurchaseOrders,
  getMyTransactions,
  createPurchaseItemReview,
  updatePurchaseOrderItemStatus,
  updatePurchaseDeliveryStatus,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { money, quantity } from '../utils/format';

export default function OrderTracking() {
  const { user } = useAuth();
  const location = useLocation();
  const [trades, setTrades] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingItemId, setUpdatingItemId] = useState('');

  const nextDeliveryStatus = {
    pending: 'preparing',
    preparing: 'ready_for_pickup',
    ready_for_pickup: 'in_transit',
    in_transit: 'delivered',
  };
  const deliveryLabel = (status) => ({
    pending: 'Awaiting farmer confirmation',
    preparing: 'Preparing produce',
    ready_for_pickup: 'Ready for pickup',
    in_transit: 'On the way',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  }[status] || status);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setTrades([]);
      setPurchases([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [tradeData, purchaseData] = await Promise.all([
        getMyTransactions(),
        getMyPurchaseOrders(),
      ]);
      setTrades(tradeData);
      setPurchases(purchaseData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleItemStatus(itemId, status) {
    setUpdatingItemId(itemId);
    setError('');
    try {
      await updatePurchaseOrderItemStatus(itemId, status);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingItemId('');
    }
  }

  async function handleDeliveryStatus(itemId, status) {
    setUpdatingItemId(itemId);
    setError('');
    try {
      await updatePurchaseDeliveryStatus(itemId, status);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingItemId('');
    }
  }

  async function handleReview(event, itemId) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setUpdatingItemId(itemId);
    setError('');
    try {
      await createPurchaseItemReview(itemId, {
        rating: Number(values.get('rating')),
        comment: values.get('comment') || undefined,
      });
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingItemId('');
    }
  }

  const placedOrderId = location.state?.placedOrderId;

  return (
    <section className="section">
      <span className="eyebrow">YOUR MARKETPLACE</span>
      <h1>Orders and fulfilment</h1>
      <p>Review your direct produce orders and accepted demand offers.</p>

      {placedOrderId && (
        <p className="order-success" role="status">
          Your order was placed successfully. Order reference: {placedOrderId}
        </p>
      )}

      {!user && (
        <p className="notice">Sign in to see your orders. <Link to="/login">Sign in</Link></p>
      )}
      {loading && user && <p>Loading your orders…</p>}
      {error && <p className="notice" role="alert">{error}</p>}
      {!loading && user && !error && purchases.length === 0 && trades.length === 0 && (
        <p className="notice">You don’t have any orders yet. Shop fresh produce or respond to a demand.</p>
      )}

      {purchases.length > 0 && (
        <section className="order-section">
          <h2>Store orders</h2>
          <div className="order-list">
            {purchases.map((order) => (
              <article className="panel order-card" key={order.id}>
                <div className="order-card-heading">
                  <div>
                    <span className="eyebrow">ORDER {order.id.slice(0, 8).toUpperCase()}</span>
                    <h2>{order.items.map((item) => item.crop).join(', ')}</h2>
                  </div>
                  <span className={`order-status status-${order.status}`}>{order.status}</span>
                </div>
                <div className="order-details">
                  <p><strong>Items</strong>{order.items.length}</p>
                  {user.role === 'buyer' ? (
                    <p><strong>Order total</strong>{money(order.total)}</p>
                  ) : (
                    <p><strong>Your items</strong>{money(order.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.price_per_unit), 0))}</p>
                  )}
                  <p><strong>Delivery location</strong>{order.delivery_location}</p>
                  <p><strong>Placed</strong>{new Date(order.created_at).toLocaleDateString()}</p>
                  {user.role === 'farmer' && <p><strong>Buyer</strong>{order.buyer_name}</p>}
                </div>
                <div className="order-lines">
                  {order.items.map((item) => (
                    <div className="order-line-wrap" key={item.id}>
                      <div className="order-line">
                        <div>
                          <strong>{item.crop}</strong>
                          <span>{quantity(item.quantity, item.unit)} · {money(item.price_per_unit)} / {item.unit}</span>
                        </div>
                        <div className="order-line-action">
                          <span className={`order-status status-${item.status}`}>{item.status}</span>
                          {user.role === 'farmer' && item.status === 'placed' && (
                            <button className="text-button" type="button" disabled={updatingItemId === item.id} onClick={() => handleItemStatus(item.id, 'confirmed')}>
                              {updatingItemId === item.id ? 'Updating…' : 'Confirm item'}
                            </button>
                          )}
                          {user.role === 'farmer' && item.status === 'confirmed' && (
                            <button className="text-button" type="button" disabled={updatingItemId === item.id} onClick={() => handleItemStatus(item.id, 'completed')}>
                              {updatingItemId === item.id ? 'Updating…' : 'Mark completed'}
                            </button>
                          )}
                          {user.role === 'buyer' && item.status === 'placed' && (
                            <button className="text-button cancel-order-item" type="button" disabled={updatingItemId === item.id} onClick={() => handleItemStatus(item.id, 'cancelled')}>
                              {updatingItemId === item.id ? 'Cancelling…' : 'Cancel item'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="delivery-progress">
                        <div className="delivery-progress-heading"><strong>Delivery</strong><span className={`delivery-status delivery-${item.delivery_status}`}>{deliveryLabel(item.delivery_status)}</span></div>
                        {user.role === 'farmer' && nextDeliveryStatus[item.delivery_status] && ['confirmed', 'completed'].includes(item.status) && (
                          <button className="text-button" type="button" disabled={updatingItemId === item.id} onClick={() => handleDeliveryStatus(item.id, nextDeliveryStatus[item.delivery_status])}>
                            {updatingItemId === item.id ? 'Updating…' : `Advance to ${deliveryLabel(nextDeliveryStatus[item.delivery_status]).toLowerCase()}`}
                          </button>
                        )}
                        {item.delivery_history?.length > 0 && <ol className="delivery-history">
                          {item.delivery_history.map((event) => <li key={event.id}>
                            <span className="delivery-history-dot" />
                            <div><strong>{deliveryLabel(event.status)}</strong>{event.note && <span>{event.note}</span>}<time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time></div>
                          </li>)}
                        </ol>}
                      </div>
                      {user.role === 'buyer' && item.status === 'completed' && (
                        item.review ? (
                          <div className="posted-review" aria-label={`Your rating: ${item.review.rating} out of 5`}>
                            <strong>{'★'.repeat(item.review.rating)}{'☆'.repeat(5 - item.review.rating)}</strong>
                            {item.review.comment && <span>{item.review.comment}</span>}
                          </div>
                        ) : (
                          <form className="review-form" onSubmit={(event) => handleReview(event, item.id)}>
                            <strong>How was this farmer?</strong>
                            <div className="review-inputs">
                              <select name="rating" defaultValue="5" aria-label="Rating" required>
                                <option value="5">★★★★★ Excellent</option>
                                <option value="4">★★★★☆ Good</option>
                                <option value="3">★★★☆☆ Okay</option>
                                <option value="2">★★☆☆☆ Poor</option>
                                <option value="1">★☆☆☆☆ Bad</option>
                              </select>
                              <input name="comment" maxLength="1000" placeholder="Leave a note (optional)" />
                              <button className="text-button" type="submit" disabled={updatingItemId === item.id}>
                                {updatingItemId === item.id ? 'Saving…' : 'Submit review'}
                              </button>
                            </div>
                          </form>
                        )
                      )}
                    </div>
                  ))}
                </div>
                <p className="order-note">Payment and delivery are coordinated directly with the farmer. Online payment and live tracking are not enabled yet.</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {trades.length > 0 && (
        <section className="order-section">
          <h2>Accepted demand offers</h2>
          <div className="order-list">
            {trades.map((order) => {
              const isBuyer = order.buyer_id === user?.id;
              const counterparty = isBuyer ? order.farmer_name : order.buyer_name;
              return (
                <article className="panel order-card" key={order.id}>
                  <div className="order-card-heading">
                    <div><span className="eyebrow">{isBuyer ? 'BUYING' : 'SELLING'}</span><h2>{order.crop}</h2></div>
                    <span className={`order-status status-${order.status}`}>{order.status}</span>
                  </div>
                  <div className="order-details">
                    <p><strong>Quantity</strong>{quantity(order.quantity, order.unit)}</p>
                    <p><strong>Price per unit</strong>{money(order.price_per_unit)}</p>
                    <p><strong>Total value</strong>{money(Number(order.quantity) * Number(order.price_per_unit))}</p>
                    <p><strong>{isBuyer ? 'Farmer' : 'Buyer'}</strong>{counterparty}</p>
                    <p><strong>Delivery location</strong>{order.delivery_location}</p>
                    <p><strong>Agreed</strong>{new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}
