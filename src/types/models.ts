export interface CampusBuilding {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lng: number;
}

export interface Restaurant {
  id: string;
  name: string;
  image_url: string | null;
  address: string;
  lat: number;
  lng: number;
  price_min: number | null; // null => "Giá chưa xác định"
  price_max: number | null;
  rating: number | null;
  avg_serve_min: number | null;
  avg_eat_min: number | null;
  verified: boolean;
  source: string | null;
  updated_at: string;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  price: number;
  description: string | null;
  image_url: string | null;
  verified: boolean;
}

export interface Review {
  id: string;
  restaurant_id: string;
  author: string;
  rating: number;
  content: string;
  source: string | null;
  verified: boolean;
}

export type CrowdLevel = 'low' | 'medium' | 'high';

export interface CrowdInfo {
  restaurant_id: string;
  time_slot: string;
  level: CrowdLevel;
  est_wait_min: number | null;
  source: string;
  reliable: boolean;
  updated_at: string;
}

export type TimeStatus = 'ok' | 'tight' | 'late' | 'unknown';

export interface RecommendedRestaurant {
  restaurant: Restaurant;
  distanceM: number;
  walkMin: number;
  /** Đi bộ đi + về (phút); luôn có, kể cả khi thiếu dữ liệu chờ món / ăn. */
  walkRoundTripMin: number;
  waitMin: number | null;
  eatMin: number | null;
  totalMin: number | null;
  remainingBufferMin: number | null;
  timeStatus: TimeStatus;
  crowd: CrowdInfo | null;
  score: number;
  reasons: string[];
}

export interface Group {
  id: string;
  code: string;
  name: string;
  creator_id: string;
  status: 'voting' | 'decided';
  decided_restaurant_id: string | null;
  decided_at: string | null;
  created_at: string;
}

/** Kết quả RPC get_group_preview: cho người có mã phòng nhưng chưa là thành viên. */
export interface GroupPreview {
  id: string;
  code: string;
  name: string;
  status: 'voting' | 'decided';
  member_count: number;
}

export interface GroupMember {
  group_id: string;
  user_id: string;
  nickname: string;
  joined_at: string;
}

export interface GroupCandidate {
  group_id: string;
  restaurant_id: string;
  added_by: string;
  added_at: string;
}

export interface Vote {
  group_id: string;
  user_id: string;
  restaurant_id: string;
  updated_at: string;
}
