import {describe,it,expect} from 'vitest';import {currencies,statuses,priceFor,checkoutSchema,profileSchema,methodSchema} from '@/lib/commerce';
describe('Reglas de comercio',()=>{
it('solo admite MXN y USD',()=>{expect(currencies.options).toEqual(['MXN','USD']);expect(currencies.safeParse('ARS').success).toBe(false)});
it('no inventa un tipo de cambio',()=>{expect(priceFor({price_mxn:15,price_usd:null},'USD',null)).toBeNull()});
it('usa el tipo de cambio configurado',()=>{expect(priceFor({price_mxn:15,price_usd:null},'USD',20)).toBe(.75)});
it('prioriza el precio USD individual',()=>{expect(priceFor({price_mxn:15,price_usd:2},'USD',20)).toBe(2)});
it('mantiene los seis estados solicitados',()=>{expect(statuses).toEqual(['Pendiente de pago','Pago en revisión','Pago confirmado','En proceso','Completado','Cancelado'])});
it('valida LD y método antes de crear pedidos',()=>{expect(checkoutSchema.safeParse({currency:'MXN',ld:'123456789',method:'9ea4389e-c40b-4b6e-a113-c9fa4c30c104'}).success).toBe(true);expect(checkoutSchema.safeParse({currency:'MXN',ld:'abc',method:'manual'}).success).toBe(false)});
it('rechaza LD inválido en perfil',()=>{expect(profileSchema.safeParse({username:'Jugador',free_fire_id:'otro-cliente'}).success).toBe(false)});
it('no activa pagos sin instrucciones reales',()=>{expect(methodSchema.safeParse({id:'9ea4389e-c40b-4b6e-a113-c9fa4c30c104',name:'Zelle',slug:'zelle',active:true,instructions:'',receiving_details:'',message:''}).success).toBe(false)});
});
