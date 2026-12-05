import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {useRouter} from '@tanstack/react-router';
import {useQueryClient} from '@tanstack/react-query';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import type {Currency} from '@/lib/commerce';

type StoreContextValue={user:User|null;authReady:boolean;currency:Currency;setCurrency:(c:Currency)=>void};
const StoreContext=createContext<StoreContextValue>({user:null,authReady:false,currency:'MXN',setCurrency:()=>{}});
export const useStore=()=>useContext(StoreContext);

export function StoreProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null);
  const [authReady,setAuthReady]=useState(false);
  const [currency,setCurrency]=useState<Currency>('MXN');
  const router=useRouter();
  const qc=useQueryClient();

  useEffect(()=>{
    let mounted=true;
    void supabase.auth.getSession().then(({data})=>{if(mounted){setUser(data.session?.user??null);setAuthReady(true);}});
    const {data}=supabase.auth.onAuthStateChange((event,session)=>{
      if(!mounted)return;
      setUser(session?.user??null);
      setAuthReady(true);
      if(event==='SIGNED_OUT'){
        qc.clear();
        void router.navigate({to:'/auth',search:{mode:'login',redirect:'/perfil'},replace:true});
      }
    });
    return()=>{mounted=false;data.subscription.unsubscribe();};
  },[qc,router]);

  return <StoreContext.Provider value={{user,authReady,currency,setCurrency}}>{children}</StoreContext.Provider>;
}
