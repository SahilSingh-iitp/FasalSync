import {useEffect,useState} from 'react';
export function useApi(loader,deps=[]) {
 const [data,setData]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
 useEffect(()=>{let active=true;loader().then(v=>active&&setData(v)).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false));return()=>{active=false;};},deps);
 return {data,loading,error};
}
