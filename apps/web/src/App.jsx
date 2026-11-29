import {Routes,Route} from 'react-router-dom';
import Navbar from './components/common/Navbar';
import Home from './pages/Home'; import FarmerDashboard from './pages/FarmerDashboard';
import BuyerDashboard from './pages/BuyerDashboard'; import ProductListing from './pages/ProductListing';
import DemandOrders from './pages/DemandOrders'; import OrderTracking from './pages/OrderTracking';
import Login from './pages/Auth/Login'; import Register from './pages/Auth/Register';
import Cart from './pages/Cart';
import ProductDetail from './pages/ProductDetail';
export default function App(){return <><Navbar/><Routes><Route path="/" element={<Home/>}/><Route path="/farmer" element={<FarmerDashboard/>}/><Route path="/buyer" element={<BuyerDashboard/>}/><Route path="/products" element={<ProductListing/>}/><Route path="/products/:id" element={<ProductDetail/>}/><Route path="/cart" element={<Cart/>}/><Route path="/demands" element={<DemandOrders/>}/><Route path="/orders" element={<OrderTracking/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/></Routes><footer className="footer">© 2026 FasalSync · Built for better farmer–buyer connections</footer></>}
