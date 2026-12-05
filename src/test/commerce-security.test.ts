import {createClient} from '@supabase/supabase-js';
import {describe,it,expect} from 'vitest';
import type {Database} from '@/integrations/supabase/types';
const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_SERVICE_ROLE_KEY'];const publicKey=process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!url||!key||!publicKey)('Tenant and administrator isolation',()=>{
it('customers cannot read other profiles, carts or orders, grant roles or change order status',async()=>{
 if(!url||!key||!publicKey)throw new Error('Test credentials unavailable');
 const client=(k:string)=>createClient<Database>(url,k,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(k.startsWith('sb_')&&h.get('Authorization')===`Bearer ${k}`)h.delete('Authorization');h.set('apikey',k);return fetch(input,{...init,headers:h})}}});
 const admin=client(key);const password=crypto.randomUUID()+'Aa9';const suffix=crypto.randomUUID();const ids:string[]=[];
 try{
 const a=await admin.auth.admin.createUser({email:`anitrax-security-a-${suffix}@example.com`,password,email_confirm:true,user_metadata:{username:'Tenant A'}});if(a.error||!a.data.user)throw new Error('Cannot create fixture A');ids.push(a.data.user.id);
 const b=await admin.auth.admin.createUser({email:`anitrax-security-b-${suffix}@example.com`,password,email_confirm:true,user_metadata:{username:'Tenant B'}});if(b.error||!b.data.user)throw new Error('Cannot create fixture B');ids.push(b.data.user.id);
 const user=client(publicKey);const login=await user.auth.signInWithPassword({email:a.data.user.email??'',password});expect(login.error).toBeNull();
 const profiles=await user.from('profiles').select('id');expect(profiles.error).toBeNull();expect(profiles.data?.map(p=>p.id)).toEqual([a.data.user.id]);
 const roles=await user.from('user_roles').insert({user_id:a.data.user.id,role:'admin'});expect(roles.error).not.toBeNull();
 const order=await admin.from('orders').insert({user_id:b.data.user.id,total:15,currency:'MXN',payment_method:'Prueba',free_fire_id:'123456789'}).select('id').single();if(order.error||!order.data)throw new Error('Cannot create order fixture');
 const foreign=await user.from('orders').select('id').eq('id',order.data.id);expect(foreign.error).toBeNull();expect(foreign.data).toEqual([]);
 const change=await user.rpc('set_order_status',{_order_id:order.data.id,_status:'Completado'});expect(change.error).not.toBeNull();
 const original=await admin.from('orders').select('status').eq('id',order.data.id).single();expect(original.data?.status).toBe('Pendiente de pago');
 const product=await admin.from('products').select('id').limit(1).single();if(!product.data)throw new Error('Missing product');
 const cart=await admin.from('cart_items').insert({user_id:b.data.user.id,product_id:product.data.id,quantity:1});expect(cart.error).toBeNull();const hiddenCart=await user.from('cart_items').select('id').eq('user_id',b.data.user.id);expect(hiddenCart.data).toEqual([]);
 const changedProfile=await user.from('profiles').update({username:'Tampered'}).eq('id',b.data.user.id).select('id');expect(changedProfile.data).toEqual([]);
 }finally{for(const id of ids){await admin.from('orders').delete().eq('user_id',id);await admin.auth.admin.deleteUser(id);}}
},30000);
});
