import * as SecureStore from 'expo-secure-store';

export interface SavedAccount {
  id: string; // UUID from local gen or random string
  nin: string;
  anem_id: string;
  supabase_user_id?: string; // Optional if we haven't synced yet
}

const ACCOUNTS_KEY = 'anem_accounts';

export const saveAccount = async (account: SavedAccount) => {
  try {
    const existing = await getAccounts();
    // Check if exists to update or add
    const index = existing.findIndex(a => a.nin === account.nin && a.anem_id === account.anem_id);
    let updated;
    if (index >= 0) {
        updated = [...existing];
        updated[index] = { ...updated[index], ...account };
    } else {
        updated = [...existing, account];
    }
    await SecureStore.setItemAsync(ACCOUNTS_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error('Error saving account', error);
  }
};

export const getAccounts = async (): Promise<SavedAccount[]> => {
  try {
    const json = await SecureStore.getItemAsync(ACCOUNTS_KEY);
    return json ? JSON.parse(json) : [];
  } catch (error) {
    console.error('Error fetching accounts', error);
    return [];
  }
};

export const removeAccount = async (localId: string) => {
    try {
        const existing = await getAccounts();
        const updated = existing.filter(a => a.id !== localId);
        await SecureStore.setItemAsync(ACCOUNTS_KEY, JSON.stringify(updated));
    } catch (error) {
        console.error('Error removing account', error);
    }
};
