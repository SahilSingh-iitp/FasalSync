import {quantity} from '../../utils/format';
export default function DemandCard({item}){return <article className="listing"><div className="crop-icon">🧺</div><div><h3>{item.crop}</h3><p>{quantity(item.requested_quantity,item.unit)} requested</p><p>📍 {item.delivery_location}</p><small>Status: {item.status}</small></div></article>}
