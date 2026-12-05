import { queryOptions } from '@tanstack/react-query';
import {getCatalog,getAccount,getAdmin} from './store.functions';
export const catalogOptions=queryOptions({queryKey:['catalog'],queryFn:()=>getCatalog(),staleTime:30000});
export const accountOptions=queryOptions({queryKey:['account'],queryFn:()=>getAccount(),staleTime:10000});
export const adminOptions=queryOptions({queryKey:['admin'],queryFn:()=>getAdmin(),staleTime:10000});
