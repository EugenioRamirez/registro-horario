begin;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('prl-certificados','prl-certificados',false,15728640,array['application/pdf'])
on conflict (id) do nothing;
create table if not exists public.prl_certificados (
 id uuid primary key default gen_random_uuid(),
 empleado text not null references public.empleados_fichas(email),
 titulo text not null check (length(titulo) between 1 and 120),
 ruta text not null unique,
 creado_en timestamptz not null default now(),
 check (ruta ~ '^[0-9a-f-]{36}\.pdf$')
);
alter table public.prl_certificados enable row level security;
revoke all on public.prl_certificados from public,anon,authenticated;
grant select on public.prl_certificados to authenticated;
create policy prl_certificados_ver on public.prl_certificados for select to authenticated
 using (empleado=public.empleados_email() or public.empleados_es_gestor());
create function public.prl_registrar(p_empleado text,p_ruta text) returns void
language plpgsql security definer set search_path=public,storage as $$
begin
 if not public.empleados_es_gestor() then raise exception 'No autorizado'; end if;
 if p_empleado is null or p_empleado<>lower(p_empleado) or p_ruta !~ '^[0-9a-f-]{36}\.pdf$' or not exists(select 1 from storage.objects o where o.bucket_id='prl-certificados' and o.name=p_ruta) then raise exception 'Documento no válido'; end if;
 insert into public.prl_certificados(empleado,titulo,ruta) values(p_empleado,'Certificado de formación en PRL',p_ruta);
end $$;
revoke all on function public.prl_registrar(text,text) from public,anon;
grant execute on function public.prl_registrar(text,text) to authenticated;
create policy prl_archivos_insertar on storage.objects for insert to authenticated
 with check (bucket_id='prl-certificados' and public.empleados_es_gestor() and name ~ '^[0-9a-f-]{36}\.pdf$');
create policy prl_archivos_ver on storage.objects for select to authenticated
 using (bucket_id='prl-certificados' and exists(select 1 from public.prl_certificados c where c.ruta=name and (c.empleado=public.empleados_email() or public.empleados_es_gestor())));
commit;
