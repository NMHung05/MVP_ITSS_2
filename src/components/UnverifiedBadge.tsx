import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Palette } from '@/constants/palette';

export function UnverifiedBadge() {
  return (
    <View style={styles.badge}>
      <Text style={styles.text}>Chưa xác minh</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.tightBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.tightText,
  },
});
