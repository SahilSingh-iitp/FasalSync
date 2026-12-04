import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'fasalsync_cart';

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  function addItem(product, requestedQuantity = 1) {
    const stock = Number(product.available_quantity ?? product.quantity);
    const addQuantity = Number(requestedQuantity);
    if (!Number.isFinite(stock) || stock <= 0 || !Number.isFinite(addQuantity) || addQuantity <= 0 || addQuantity > stock) return false;

    setItems((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: Math.min(item.quantity + addQuantity, stock), stock }
            : item,
        );
      }

      return [...current, {
        id: product.id,
        crop: product.crop,
        unit: product.unit,
        price: Number(product.price_per_unit),
        stock,
          quantity: addQuantity,
        location: product.location,
        farmerName: product.farmer_name || 'Local farmer',
        image_url: product.image_url || null,
      }];
    });
    return true;
  }

  function setQuantity(productId, quantity) {
    const parsed = Number(quantity);
    setItems((current) => current.map((item) => {
      if (item.id !== productId || !Number.isFinite(parsed) || parsed <= 0) return item;
      return { ...item, quantity: Math.min(parsed, item.stock) };
    }));
  }

  function removeItem(productId) {
    setItems((current) => current.filter((item) => item.id !== productId));
  }

  function clearCart() {
    setItems([]);
  }

  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const value = useMemo(() => ({ items, itemCount, total, addItem, setQuantity, removeItem, clearCart }), [items, itemCount, total]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
