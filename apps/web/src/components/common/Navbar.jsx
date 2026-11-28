import {Link} from 'react-router-dom';
export default function Navbar(){return <nav className="nav"><Link className="brand" to="/">🌱 FasalSync</Link><div><Link to="/farmer">Farmer</Link><Link to="/buyer">Buyer</Link><a href="http://localhost:4000/health" target="_blank" rel="noreferrer">API status ↗</a></div></nav>}
