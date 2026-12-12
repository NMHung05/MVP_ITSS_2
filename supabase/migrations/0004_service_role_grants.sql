-- ITSSN Team A MVP: quyền cho service_role (secret key)
-- Project Supabase mới không tự cấp quyền bảng cho service_role, nên script
-- supabase/seed.ts nhận lỗi 42501 "permission denied". service_role chỉ dùng
-- trên máy dev (seed), không bao giờ nằm trong app.

grant usage on schema public to service_role;

grant select, insert, update, delete
  on public.restaurants, public.menu_items, public.reviews, public.crowd_info,
     public.groups, public.group_members, public.group_candidates, public.votes
  to service_role;
