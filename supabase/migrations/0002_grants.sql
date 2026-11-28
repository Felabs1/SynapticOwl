-- Newer Supabase projects don't automatically grant API roles access to tables created
-- in the SQL editor. Our server (service_role / secret key) needs them; the browser never
-- touches these tables, so anon/authenticated get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.doc_chunks to service_role;
grant select, insert, update, delete on table public.quiz_results to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.match_doc_chunks(vector, int) to service_role;
