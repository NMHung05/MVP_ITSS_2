import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { Palette } from '@/constants/palette';
import { createGroup, fetchMyGroups, joinGroup } from '@/lib/api/groups';
import { useProfileStore } from '@/lib/store/profile';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { Group } from '@/types/models';

export default function GroupsScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupName, setGroupName] = useState('');
  const nickname = useProfileStore((s) => s.nickname);
  const setNickname = useProfileStore((s) => s.setNickname);
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMyGroups();
      setGroups(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadGroups();
    }, [loadGroups]),
  );

  async function handleCreate() {
    if (!groupName.trim() || !nickname.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên nhóm và biệt danh của bạn.');
      return;
    }
    setSubmitting(true);
    try {
      const group = await createGroup(groupName.trim(), nickname.trim());
      setGroupName('');
      router.push(`/g/${group.code}`);
    } catch (err) {
      Alert.alert(
        'Không tạo được nhóm',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin() {
    if (!joinCode.trim() || !nickname.trim()) {
      Alert.alert(
        'Thiếu thông tin',
        'Vui lòng nhập mã phòng (6 ký tự) và biệt danh của bạn.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const group = await joinGroup(joinCode.trim(), nickname.trim());
      setJoinCode('');
      router.push(`/g/${group.code}`);
    } catch (err) {
      Alert.alert(
        'Không thể tham gia',
        err instanceof Error ? err.message : 'Vui lòng kiểm tra lại mã phòng.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={groups}
      keyExtractor={(g) => g.id}
      ListHeaderComponent={
        <View style={styles.forms}>
          {!isSupabaseConfigured ? (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>
                Chưa cấu hình Supabase (.env). Tính năng nhóm & bình chọn realtime cần kết nối Supabase.
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Thông tin của bạn</Text>
            <TextInput
              style={styles.input}
              placeholder="Biệt danh (vd: Hùng D3)"
              value={nickname}
              onChangeText={setNickname}
              placeholderTextColor={Palette.textMuted}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tạo nhóm mới</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên nhóm (vd: Ăn trưa team A)"
              value={groupName}
              onChangeText={setGroupName}
              placeholderTextColor={Palette.textMuted}
            />
            <Pressable
              style={styles.primaryBtn}
              onPress={handleCreate}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>Tạo phòng & lấy mã mời</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tham gia bằng mã phòng</Text>
            <TextInput
              style={styles.input}
              placeholder="Nhập mã 6 ký tự (vd: ABC234)"
              value={joinCode}
              onChangeText={(t) => setJoinCode(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={6}
              placeholderTextColor={Palette.textMuted}
            />
            <Pressable
              style={styles.secondaryBtn}
              onPress={handleJoin}
              disabled={submitting}
            >
              <Text style={styles.secondaryBtnText}>Tham gia nhóm</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Nhóm đã tham gia</Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.groupRow}
          onPress={() => router.push(`/g/${item.code}`)}
        >
          <View>
            <Text style={styles.groupName}>{item.name}</Text>
            <Text style={styles.groupCode}>Mã phòng: {item.code}</Text>
          </View>
          <View
            style={[
              styles.statusPill,
              item.status === 'decided' ? styles.statusDecided : styles.statusVoting,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                item.status === 'decided'
                  ? styles.statusTextDecided
                  : styles.statusTextVoting,
              ]}
            >
              {item.status === 'decided' ? 'Đã chốt' : 'Đang chọn'}
            </Text>
          </View>
        </Pressable>
      )}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={Palette.primary} style={{ marginTop: 20 }} />
        ) : (
          <EmptyState
            title="Chưa có nhóm nào"
            description="Tạo nhóm mới hoặc nhập mã phòng từ bạn bè để cùng bình chọn quán ăn trưa."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  forms: {
    gap: 14,
    marginBottom: 12,
  },
  notice: {
    backgroundColor: Palette.tightBg,
    padding: 12,
    borderRadius: 12,
  },
  noticeText: {
    color: Palette.tightText,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.text,
  },
  input: {
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Palette.text,
    backgroundColor: Palette.bg,
  },
  primaryBtn: {
    backgroundColor: Palette.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryBtn: {
    backgroundColor: Palette.primarySoft,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: Palette.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.text,
    marginTop: 6,
  },
  groupRow: {
    backgroundColor: Palette.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  groupName: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.text,
  },
  groupCode: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusVoting: {
    backgroundColor: Palette.tightBg,
  },
  statusDecided: {
    backgroundColor: Palette.okBg,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusTextVoting: {
    color: Palette.tightText,
  },
  statusTextDecided: {
    color: Palette.okText,
  },
});
