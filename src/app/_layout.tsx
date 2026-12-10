import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Palette } from '@/constants/palette';
import { ensureAnonymousSession } from '@/lib/supabase';

export default function RootLayout() {
  useEffect(() => {
    void ensureAnonymousSession();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Palette.surface },
          headerTintColor: Palette.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: Palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="restaurants/[id]"
          options={{ title: 'Chi tiết quán', headerBackTitle: 'Quay lại' }}
        />
        <Stack.Screen
          name="g/[code]"
          options={{ title: 'Phòng nhóm', headerBackTitle: 'Nhóm' }}
        />
      </Stack>
    </>
  );
}
