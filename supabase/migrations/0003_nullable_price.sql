-- ITSSN Team A MVP: cho phép khoảng giá để trống
-- Nhiều quán thật quanh ĐHBK chưa có nguồn công khai ghi giá. Theo quy tắc
-- "không tạo số liệu giả", giá chưa biết để null và app hiển thị "Giá chưa xác định".

alter table public.restaurants alter column price_min drop not null;
alter table public.restaurants alter column price_max drop not null;
