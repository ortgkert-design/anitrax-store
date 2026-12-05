import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {useRouter} from '@tanstack/react-router';
import {useQueryClient} from '@tanstack/react-query';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import type {Currency} from '@/lib/commerce';

const StoreContext=createContext<{user:User|null;currency:Currency;setCurrency:(c:Currency)=>void}>({user:null,currency:'MXN',setCurrency:()=>{}});
export const useStore=()=>useContext(StoreContext);

export function StoreProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null);
  const [currency,setCurrency]=useState<Currency>('MXN');
  const router=useRouter();
  const qc=useQueryClient();

  useEffect(()=>{
    let mounted=true;
    supabase.auth.getSession().then(({data})=>{if(mounted)setUser(data.session?.user??null);});
    const {data}=supabase.auth.onAuthStateChange((event,session)=>{
      setUser(session?.user??null);
      if(event==='SIGNED_OUT'){
        qc.clear();
        void router.navigate({to:'/auth',search:{mode:'login',redirect:'/perfil'},replace:true});
      }
      // The destination loader already fetches the account data after SIGNED_IN.
      // Avoid invalidating every protected query here: it caused duplicate requests
      // and a race with the route guard while Supabase persisted the session.
    });
    return()=>{mounted=false;data.subscription.unsubscribe();};
  },[qc,router]);

  return <StoreContext.Provider value={{user,currency,setCurrency}}>{children}</StoreContext.Provider>;
}
