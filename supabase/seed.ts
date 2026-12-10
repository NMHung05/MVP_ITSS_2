/**
 * Seed script (Task #4, #14): đẩy dữ liệu từ src/data/*.json lên Supabase.
 * Chạy trên máy dev với service_role key:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx supabase/seed.ts
 */
import { createClient } from '@supabase/supabase-js';
import * as fs from 'node:fs';
import * as path from 'node:path';

const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false },
});

async function main() {
  const dataDir = path.resolve(__dirname, '../src/data');
  const restaurantsData = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'restaurants.json'), 'utf8'),
  );
  const crowdData = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'crowd.json'), 'utf8'),
  );

  const restaurants = restaurantsData.restaurants ?? [];
  const menuItems = restaurantsData.menu_items ?? [];
  const reviews = restaurantsData.reviews ?? [];
  const crowdInfo = crowdData.crowd_info ?? [];

  if (restaurants.length > 0) {
    const { error } = await supabase
      .from('restaurants')
      .upsert(restaurants, { onConflict: 'id' });
    if (error) throw error;
    console.log(`Upserted ${restaurants.length} restaurants`);
  } else {
    console.log('No restaurants to seed (TODO in src/data/restaurants.json)');
  }

  if (menuItems.length > 0) {
    const { error } = await supabase
      .from('menu_items')
      .upsert(menuItems, { onConflict: 'id' });
    if (error) throw error;
    console.log(`Upserted ${menuItems.length} menu_items`);
  }

  if (reviews.length > 0) {
    const { error } = await supabase
      .from('reviews')
      .upsert(reviews, { onConflict: 'id' });
    if (error) throw error;
    console.log(`Upserted ${reviews.length} reviews`);
  }

  if (crowdInfo.length > 0) {
    const { error } = await supabase
      .from('crowd_info')
      .upsert(crowdInfo, { onConflict: 'restaurant_id,time_slot' });
    if (error) throw error;
    console.log(`Upserted ${crowdInfo.length} crowd_info rows`);
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
