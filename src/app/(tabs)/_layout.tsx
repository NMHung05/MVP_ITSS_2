import { Tabs } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { Palette } from '@/constants/palette';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Palette.primary,
        tabBarInactiveTintColor: Palette.textMuted,
        tabBarStyle: {
          backgroundColor: Palette.surface,
          borderTopColor: Palette.border,
        },
        headerStyle: { backgroundColor: Palette.surface },
        headerTitleStyle: { fontWeight: '700', color: Palette.text },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tìm quán',
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>🍜</Text>
          ),
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: 'Nhóm',
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>👥</Text>
          ),
        }}
      />
    </Tabs>
  );
}
