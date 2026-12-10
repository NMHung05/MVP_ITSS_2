import restaurantsBundle from '@/data/restaurants.json';
import crowdBundle from '@/data/crowd.json';
import { getSupabaseClient } from '@/lib/supabase';
import type { CrowdInfo, MenuItem, Restaurant, Review } from '@/types/models';

const localRestaurants = (restaurantsBundle.restaurants ?? []) as Restaurant[];
const localMenuItems = (restaurantsBundle.menu_items ?? []) as MenuItem[];
const localReviews = (restaurantsBundle.reviews ?? []) as Review[];
const localCrowd = (crowdBundle.crowd_info ?? []) as CrowdInfo[];

export async function fetchRestaurantsWithCrowd(): Promise<{
  restaurants: Restaurant[];
  crowdList: CrowdInfo[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { restaurants: localRestaurants, crowdList: localCrowd };
  }

  const [{ data: restaurants, error: rErr }, { data: crowd, error: cErr }] =
    await Promise.all([
      supabase.from('restaurants').select('*').order('name'),
      supabase.from('crowd_info').select('*'),
    ]);

  if (rErr) {
    console.warn('Failed to load restaurants from Supabase:', rErr.message);
    return { restaurants: localRestaurants, crowdList: localCrowd };
  }

  return {
    restaurants: (restaurants as Restaurant[]) ?? [],
    crowdList: cErr ? localCrowd : ((crowd as CrowdInfo[]) ?? []),
  };
}

export async function fetchRestaurantDetail(id: string): Promise<{
  restaurant: Restaurant | null;
  menuItems: MenuItem[];
  reviews: Review[];
  crowd: CrowdInfo[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      restaurant: localRestaurants.find((r) => r.id === id) ?? null,
      menuItems: localMenuItems.filter((m) => m.restaurant_id === id),
      reviews: localReviews.filter((rv) => rv.restaurant_id === id),
      crowd: localCrowd.filter((c) => c.restaurant_id === id),
    };
  }

  const [
    { data: restaurant },
    { data: menuItems },
    { data: reviews },
    { data: crowd },
  ] = await Promise.all([
    supabase.from('restaurants').select('*').eq('id', id).maybeSingle(),
    supabase.from('menu_items').select('*').eq('restaurant_id', id),
    supabase.from('reviews').select('*').eq('restaurant_id', id),
    supabase.from('crowd_info').select('*').eq('restaurant_id', id),
  ]);

  return {
    restaurant: (restaurant as Restaurant) ?? null,
    menuItems: (menuItems as MenuItem[]) ?? [],
    reviews: (reviews as Review[]) ?? [],
    crowd: (crowd as CrowdInfo[]) ?? [],
  };
}
