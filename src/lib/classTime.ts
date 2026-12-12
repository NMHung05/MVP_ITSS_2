/**
 * Giờ vào lớp dạng "HH:MM" (24h). Sinh viên nhớ giờ vào lớp hơn là "còn bao nhiêu phút",
 * nên app cho nhập giờ và tự tính số phút còn lại theo đồng hồ.
 */

const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_PER_DAY = 24 * 60;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Trả về số phút tính từ 00:00, hoặc null nếu chuỗi không đúng dạng HH:MM. */
export function parseClassTime(value: string): number | null {
  const match = CLOCK_RE.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatClock(minutesOfDay: number): string {
  const m = ((Math.round(minutesOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/**
 * Số phút (làm tròn xuống) từ `now` tới giờ vào lớp trong cùng ngày.
 * Âm hoặc 0 nghĩa là đã tới / đã qua giờ vào lớp. Null nếu giờ không hợp lệ.
 */
export function minutesUntilClassTime(classTime: string, now: Date): number | null {
  const target = parseClassTime(classTime);
  if (target == null) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  return Math.floor(target - nowMin);
}

/** Cộng / trừ phút, quay vòng trong ngày (23:55 + 10 → 00:05). */
export function shiftClassTime(classTime: string, deltaMin: number): string {
  const base = parseClassTime(classTime) ?? 0;
  return formatClock(base + deltaMin);
}

/** Gợi ý giờ vào lớp khi bật chế độ giờ: khoảng 45 phút nữa, làm tròn lên mốc 15 phút. */
export function suggestClassTime(now: Date): string {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return formatClock(Math.ceil((nowMin + 45) / 15) * 15);
}
