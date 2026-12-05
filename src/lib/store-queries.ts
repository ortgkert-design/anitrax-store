import { queryOptions } from '@tanstack/react-query';
import {getCatalog,getAccount,getAdmin} from './store.functions';
export const catalogOptions=queryOptions({queryKey:['catalog'],queryFn:()=>getCatalog(),staleTime:300000,gcTime:900000,refetchOnWindowFocus:false});
export const accountOptions=queryOptions({queryKey:['account'],queryFn:()=>getAccount(),staleTime:30000,gcTime:300000,refetchOnWindowFocus:false});
export const adminOptions=queryOptions({queryKey:['admin'],queryFn:()=>getAdmin(),staleTime:30000,gcTime:300000,refetchOnWindowFocus:false});
