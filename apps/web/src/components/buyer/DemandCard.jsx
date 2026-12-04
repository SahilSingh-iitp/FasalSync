import { money, quantity } from '../../utils/format';

export default function DemandCard({ item }) {
  if (!item) return null;

  const remaining = Math.max(
    Number(item.requested_quantity || 0) - Number(item.accepted_quantity || 0),
    0,
  );

  return (
    <article className="panel demand-panel demand-card">
      <div className="demand-match-heading">
        <div>
          <span className="eyebrow">{item.buyer_name ? `REQUEST FROM ${item.buyer_name}` : 'YOUR REQUEST'}</span>
          <h3>{item.crop}</h3>
        </div>
        <span className={`order-status status-${item.status || 'open'}`}>
          {(item.status || 'open').replaceAll('_', ' ')}
        </span>
      </div>
      <div className="demand-card-details">
        <p><strong>Requested</strong>{quantity(item.requested_quantity, item.unit)}</p>
        {Number(item.accepted_quantity) > 0 && (
          <p><strong>Still needed</strong>{quantity(remaining, item.unit)}</p>
        )}
        <p><strong>Grade</strong>{item.grade || 'standard'}</p>
        <p><strong>Delivery</strong>{item.delivery_location}</p>
        {item.max_price_per_unit != null && (
          <p><strong>Maximum price</strong>{money(item.max_price_per_unit)} / {item.unit}</p>
        )}
        {item.required_by && (
          <p><strong>Needed by</strong>{new Date(item.required_by).toLocaleDateString()}</p>
        )}
      </div>
    </article>
  );
}
