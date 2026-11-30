begin;
alter table public.prl_certificados add column azure_key text unique check (azure_key ~ '^[a-f0-9]{32}/prl\.pdf$');
alter table public.prl_certificados add column sha256 text check (sha256 ~ '^[a-f0-9]{64}$');
alter table public.prl_certificados alter column ruta drop not null;
alter table public.prl_certificados add constraint prl_ubicacion_valida check ((azure_key is null and sha256 is null and ruta is not null) or (azure_key is not null and sha256 is not null));
create function public.prl_guardar_azure(p_empleado text,p_id uuid,p_azure_key text,p_sha256 text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if not public.empleados_es_gestor() then raise exception 'No autorizado'; end if;
 if p_empleado is null or p_empleado<>lower(p_empleado) or not exists(select 1 from public.empleados_fichas where email=p_empleado) or p_azure_key is null or p_azure_key !~ '^[a-f0-9]{32}/prl\.pdf$' or p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$' then raise exception 'Documento no válido'; end if;
 if p_id is null then
  insert into public.prl_certificados(empleado,titulo,azure_key,sha256) values(p_empleado,'Certificado de formación en PRL',p_azure_key,p_sha256);
 else
  update public.prl_certificados set azure_key=p_azure_key,sha256=p_sha256 where id=p_id and empleado=p_empleado and azure_key is null;
  if not found then raise exception 'Certificado no encontrado o ya migrado'; end if;
 end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.prl_guardar_azure(text,uuid,text,text) from public,anon;
grant execute on function public.prl_guardar_azure(text,uuid,text,text) to authenticated;
commit;
