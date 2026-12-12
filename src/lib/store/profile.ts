import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Biệt danh dùng khi tạo / tham gia nhóm, lưu trên máy để không phải gõ lại
 * (giảm rào cản tham gia nhóm – phản hồi phỏng vấn giải pháp, câu 6).
 */
interface ProfileState {
  nickname: string;
  setNickname: (nickname: string) => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      nickname: '',
      setNickname: (nickname) => set({ nickname }),
    }),
    {
      name: 'itssn-teama-profile',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
