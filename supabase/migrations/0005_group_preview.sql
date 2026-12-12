-- ITSSN Team A MVP: xem trước nhóm từ link mời
-- RLS chỉ cho thành viên đọc bảng groups, nên người mở link mời (chưa là thành viên)
-- không đọc được nhóm và app báo nhầm "Mã không hợp lệ". Hàm này trả về thông tin
-- tối thiểu cho người đã có mã phòng; không lộ thành viên, ứng viên hay phiếu bầu.

create or replace function public.get_group_preview(p_code text)
returns table (id uuid, code text, name text, status text, member_count integer)
language sql
security definer
stable
set search_path = public
as $$
  select g.id, g.code, g.name, g.status,
         (select count(*)::integer from public.group_members m where m.group_id = g.id)
  from public.groups g
  where g.code = upper(trim(coalesce(p_code, '')));
$$;

revoke execute on function public.get_group_preview(text) from public;
grant execute on function public.get_group_preview(text) to authenticated;
