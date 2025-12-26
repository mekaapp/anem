import { create } from 'zustand';
import { SavedAccount } from '../utils/secureStorage';

interface AppState {
  theme: 'light' | 'dark';
  currentAccount: SavedAccount | null;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setCurrentAccount: (account: SavedAccount | null) => void;
}

export const useStore = create<AppState>((set) => ({
  theme: 'light',
  currentAccount: null,
  toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
  setTheme: (theme) => set({ theme }),
  setCurrentAccount: (account) => set({ currentAccount: account }),
}));
