import {createFileRoute,Outlet,redirect} from '@tanstack/react-router';
import {supabase} from '@/integrations/supabase/client';

export const Route=createFileRoute('/_authenticated')({
  ssr:false,
  beforeLoad:async({location})=>{
    // getSession reads the already-persisted browser session and avoids an
    // unnecessary network round-trip during the login redirect.
    const {data,error}=await supabase.auth.getSession();
    if(error||!data.session?.user)throw redirect({to:'/auth',search:{mode:'login',redirect:location.pathname}});
  },
  component:()=> <Outlet/>,
});
