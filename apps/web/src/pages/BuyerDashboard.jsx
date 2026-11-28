import {useApi} from '../hooks/useApi';
import {getDemands} from '../services/api';
import DemandCard from '../components/buyer/DemandCard';
export default function BuyerDashboard(){const {data,loading,error}=useApi(getDemands,[]);return <section className="section"><span className="eyebrow">BUYER SPACE</span><h1>Find the supply you need.</h1><p>Browse active buyer requests and discover the demand workflow.</p><div className="cards">{loading&&<p>Loading…</p>}{error&&<p className="notice">{error}</p>}{data.map(x=><DemandCard key={x.id} item={x}/>)}</div><p className="notice">Create demand requests using POST /api/demands. The demand creation form is a team implementation task.</p></section>}
