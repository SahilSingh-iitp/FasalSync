import {useState} from 'react';
import {api} from '../services/api';
import {useApi} from '../hooks/useApi';
import {getProducts} from '../services/api';
import ListingCard from '../components/farmer/ListingCard';
export default function FarmerDashboard(){
 const {data,loading,error}=useApi(getProducts,[]); const [message,setMessage]=useState('');
 async function submit(e){e.preventDefault();const f=new FormData(e.currentTarget);try{await api('/api/products',{method:'POST',body:JSON.stringify({crop:f.get('crop'),quantity:Number(f.get('quantity')),unit:f.get('unit'),grade:f.get('grade'),location:f.get('location'),pricePerUnit:Number(f.get('price'))})});setMessage('Listing created. Refresh to see it.');e.currentTarget.reset();}catch(err){setMessage(err.message);}}
 return <section className="section"><span className="eyebrow">FARMER SPACE</span><h1>Your produce, your terms.</h1><p>Create a listing so buyers can discover what you grow.</p><div className="dashboard-grid"><form className="panel form" onSubmit={submit}><h2>Create a listing</h2><label>Crop<input name="crop" required placeholder="e.g. Tomato"/></label><div className="two"><label>Quantity<input name="quantity" type="number" min="0.01" step="0.01" required/></label><label>Unit<select name="unit"><option>kg</option><option>quintal</option><option>tonne</option></select></label></div><div className="two"><label>Grade<input name="grade" defaultValue="standard"/></label><label>Price per unit (₹)<input name="price" type="number" min="0" step="0.01" required/></label></div><label>Location<input name="location" required placeholder="Village, district"/></label><button className="btn">Publish listing</button>{message&&<p className="notice">{message}</p>}</form><div><h2>Marketplace listings</h2>{loading&&<p>Loading…</p>}{error&&<p className="notice">{error}</p>}{data.slice(0,5).map(x=><ListingCard key={x.id} item={x}/>)}</div></div></section>
}
