import { money, quantity } from '../../utils/format';
import { fallbackProduceImage, produceImage } from '../../utils/produceImage';

export default function ListingCard({ item }) {
  return (
    <article className="listing">
      <img
        className="crop-icon listing-photo"
        src={produceImage(item)}
        alt={`${item.crop} produce`}
        loading="lazy"
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = fallbackProduceImage();
        }}
      />
      <div><h3>{item.crop}</h3><p>{quantity(item.quantity, item.unit)} · Grade {item.grade}</p><p>📍 {item.location}</p><b>{money(item.price_per_unit)} / {item.unit}</b></div>
    </article>
  );
}
