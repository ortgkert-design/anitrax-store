import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {useRouter} from '@tanstack/react-router';
import {useQueryClient} from '@tanstack/react-query';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import type {Currency} from '@/lib/commerce';
const StoreContext=createContext<{user:User|null;currency:Currency;setCurrency:(c:Currency)=>void}>({user:null,currency:'MXN',setCurrency:()=>{}});
export const useStore=()=>useContext(StoreContext);
export function StoreProvider({children}:{children:ReactNode}){const [user,setUser]=useState<User|null>(null);const [currency,setCurrency]=useState<Currency>('MXN');const router=useRouter();const qc=useQueryClient();useEffect(()=>{let mounted=true;supabase.auth.getUser().then(({data})=>{if(mounted)setUser(data.user);});const {data}=supabase.auth.onAuthStateChange((event,session)=>{setUser(session?.user??null);if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;queueMicrotask(()=>{if(event==='SIGNED_OUT'){qc.clear();router.navigate({to:'/auth',search:{mode:'login',redirect:'/perfil'},replace:true});}else{qc.invalidateQueries({queryKey:['account']});qc.invalidateQueries({queryKey:['finance']});qc.invalidateQueries({queryKey:['points']});qc.invalidateQueries({queryKey:['wallet']});qc.invalidateQueries({queryKey:['pay']});}router.invalidate();});});return()=>{mounted=false;data.subscription.unsubscribe();};},[qc,router]);return <StoreContext.Provider value={{user,currency,setCurrency}}>{children}</StoreContext.Provider>}
