import AsyncStorage from "@react-native-async-storage/async-storage";

const storageKey = "family-forest-device-id";

function createDeviceId() {
  const random = Math.random().toString(36).slice(2);
  return `device-${Date.now()}-${random}`;
}

export async function getDeviceId() {
  const existing = await AsyncStorage.getItem(storageKey);
  if (existing) {
    return existing;
  }

  const created = createDeviceId();
  await AsyncStorage.setItem(storageKey, created);
  return created;
}
