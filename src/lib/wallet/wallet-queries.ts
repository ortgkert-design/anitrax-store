import { queryOptions } from '@tanstack/react-query';
import { getWallet, getWalletAdmin } from './wallet.functions';
export const walletOptions = queryOptions({ queryKey: ['wallet'], queryFn: () => getWallet() });
export const walletAdminOptions = queryOptions({ queryKey: ['wallet-admin'], queryFn: () => getWalletAdmin() });
