import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Palette } from '@/constants/palette';
import type { CrowdInfo, CrowdLevel } from '@/types/models';

interface Props {
  crowd: CrowdInfo | null;
}

const LEVEL_LABEL: Record<CrowdLevel, string> = {
  low: 'Vắng',
  medium: 'Vừa',
  high: 'Đông',
};

export function CrowdBadge({ crowd }: Props) {
  if (!crowd || !crowd.reliable) {
    return (
      <View style={[styles.badge, { backgroundColor: Palette.neutralBg }]}>
        <Text style={[styles.text, { color: Palette.neutralText }]}>
          Độ đông: Chưa có thông tin
        </Text>
      </View>
    );
  }

  const bg =
    crowd.level === 'low'
      ? Palette.okBg
      : crowd.level === 'medium'
        ? Palette.tightBg
        : Palette.dangerBg;
  const fg =
    crowd.level === 'low'
      ? Palette.okText
      : crowd.level === 'medium'
        ? Palette.tightText
        : Palette.dangerText;

  const waitPart =
    crowd.est_wait_min != null ? ` · chờ ~${crowd.est_wait_min}p` : '';
  const updatedTime = crowd.updated_at ? crowd.updated_at.slice(0, 10) : '';

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>
        {LEVEL_LABEL[crowd.level]}
        {waitPart}
        {updatedTime ? ` (${updatedTime})` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
