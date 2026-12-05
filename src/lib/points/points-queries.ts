import { queryOptions } from '@tanstack/react-query';
import { getPoints,getPointsAdmin } from './points.functions';
export const pointsOptions=queryOptions({queryKey:['points'],queryFn:()=>getPoints(),staleTime:15_000});
export const pointsAdminOptions=queryOptions({queryKey:['points-admin'],queryFn:()=>getPointsAdmin()});
