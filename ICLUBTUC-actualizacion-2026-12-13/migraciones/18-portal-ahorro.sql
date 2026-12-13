-- ICLUB · 18 · Portal del cliente: el cliente ve SU plan de ahorro (aportes, avance, entrega).
-- Requiere 13. Se puede ejecutar más de una vez. No toca datos: solo cambia qué se le muestra al cliente.
-- Al cliente le llega lo mínimo: sin cuentas, sin quién cargó, sin costos ni ganancias, sin notas internas.
begin;
create or replace function public.iclub_get_state(p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ph text; d jsonb; v timestamptz; r text; pub jsonb; st jsonb; ah jsonb;
begin
  ph:=iclub_private.session_phone(p_token);
  if ph is null then return jsonb_build_object('ok',false,'error','Tu sesión venció. Volvé a ingresar.'); end if;
  select data,updated_at into d,v from public.portal_state where id='main';
  select role into r from iclub_private.users where phone=ph;
  if r='staff' then
    select jsonb_build_object('name',name,'perms',perms) into st from iclub_private.staff where phone=ph;
    return jsonb_build_object('ok',true,'user',ph,'role','staff','staff',coalesce(st,'{}'::jsonb),'data',d,'version',v);
  end if;
  if r is distinct from 'admin' then
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id',p->'id','equipo',p->'equipo','usd',p->'usd','pagos',p->'pagos','freq',p->'freq','inicio',p->'inicio','f',p->'f','at',p->'at','diaPago',p->'diaPago','estado',p->'estado','moneda',p->'moneda',
      'aportes',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('f',a->'f','at',a->'at','usd',a->'usd','ars',a->'ars','rate',a->'rate','medio',a->'medio','tipo',a->'tipo','equipo',a->'equipo','adelanto',a->'adelanto')))
                         from jsonb_array_elements(coalesce(p->'aportes','[]'::jsonb)) a),'[]'::jsonb),
      'entrega',case when p ? 'entrega' then jsonb_strip_nulls(jsonb_build_object('f',p#>'{entrega,f}','retiro',p#>'{entrega,retiro}')) end,
      'cancel',case when p ? 'cancel' then jsonb_strip_nulls(jsonb_build_object('f',p#>'{cancel,f}')) end
    ))),'[]'::jsonb) into ah
    from jsonb_array_elements(coalesce(d->'ahorros','[]'::jsonb)) p
    where right(regexp_replace(coalesce(p->>'phone',''),'\D','','g'),10)=right(regexp_replace(ph,'\D','','g'),10) and length(regexp_replace(ph,'\D','','g'))>=8;
    select data into pub from public.storefront_state where id='main';
    d:=coalesce(pub,'{}'::jsonb) || jsonb_build_object(
      'clients',jsonb_build_object(ph,coalesce(d->'clients'->ph,'{}'::jsonb)-'pass'-'auth_source'),
      'settings',coalesce(pub->'settings','{}'::jsonb),
      'pedidos',coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(d->'pedidos','[]'::jsonb)) x where x->>'phone'=ph),'[]'::jsonb),
      'ahorros',ah
    );
  end if;
  return jsonb_build_object('ok',true,'user',case when r='admin' then 'admin' else ph end,'role',coalesce(r,'client'),'data',d,'version',v);
end $$;
grant execute on function public.iclub_get_state(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
select 18 as version_instalada;
