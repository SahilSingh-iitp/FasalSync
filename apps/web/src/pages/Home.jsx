import {Link} from 'react-router-dom';
import {useApi} from '../hooks/useApi';
import {getProducts} from '../services/api';
import ListingCard from '../components/farmer/ListingCard';
import AssistantPanel from '../components/ai-assistant/AssistantPanel';
export default function Home(){
 const {data,loading,error}=useApi(getProducts,[]);
 return <><section className="hero"><div><span className="eyebrow">A BETTER WAY FROM FARM TO MARKET</span><h1>Good produce deserves<br/><em>a better connection.</em></h1><p>FasalSync connects farmers directly with households, retailers, restaurants and businesses.</p><div className="actions"><Link className="btn" to="/farmer">I'm a farmer</Link><Link className="btn secondary" to="/buyer">I'm a buyer</Link></div></div><div className="hero-art">🌱<span>Farmers ↔ Buyers</span></div></section><section className="section"><div className="section-head"><div><span className="eyebrow">THE MARKETPLACE</span><h2>Fresh from the source</h2></div><Link to="/buyer">Explore demand →</Link></div>{loading&&<p>Loading marketplace…</p>}{error&&<p className="notice">Backend connection unavailable: {error}. Start the API to see live listings.</p>}{!loading&&!error&&data.length===0&&<p className="notice">No active listings yet. Demo data can be added through the API.</p>}<div className="cards">{data.slice(0,6).map(x=><ListingCard key={x.id} item={x}/>)}</div></section><AssistantPanel/></>
}
