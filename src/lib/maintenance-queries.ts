import { queryOptions } from '@tanstack/react-query';
import { getMaintenance } from './maintenance.functions';

export const maintenanceOptions = queryOptions({
  queryKey: ['maintenance'],
  queryFn: () => getMaintenance(),
  staleTime: 0,
  refetchInterval: 5000,
  refetchIntervalInBackground: true,
});