import {money,quantity} from '../../utils/format';
export default function ListingCard({item}){return <article className="listing"><div className="crop-icon">🌾</div><div><h3>{item.crop}</h3><p>{quantity(item.quantity,item.unit)} · Grade {item.grade}</p><p>📍 {item.location}</p><b>{money(item.price_per_unit)} / {item.unit}</b></div></article>}
