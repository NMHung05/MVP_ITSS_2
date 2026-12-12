-- ITSSN Team A MVP: quyền truy cập cho Data API
-- Project Supabase mới không tự cấp quyền bảng cho role anon/authenticated,
-- nên app nhận lỗi 42501 "permission denied". RLS ở 0001_init.sql vẫn giới hạn
-- dòng nào được đọc; file này chỉ cấp quyền ở mức bảng/hàm.
-- Người dùng đăng nhập ẩn danh mang role "authenticated".

grant usage on schema public to anon, authenticated;

-- Dữ liệu quán: ai cũng đọc được
grant select on public.restaurants, public.menu_items, public.reviews, public.crowd_info
  to anon, authenticated;

-- Dữ liệu nhóm: chỉ đọc (RLS lọc theo thành viên); ghi qua RPC bên dưới
grant select on public.groups, public.group_members, public.group_candidates, public.votes
  to authenticated;

-- Hàm dùng trong RLS policy và các RPC app gọi
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.create_group(text, text) to authenticated;
grant execute on function public.join_group(text, text) to authenticated;
grant execute on function public.add_candidate(uuid, text) to authenticated;
grant execute on function public.cast_vote(uuid, text) to authenticated;
grant execute on function public.confirm_choice(uuid, text) to authenticated;
