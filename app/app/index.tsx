import { Redirect } from "expo-router";
import { Text } from "react-native";
import { Screen } from "../src/components/ui";
import { useAuthStore } from "../src/stores/authStore";

export default function IndexScreen() {
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  if (!isHydrated) {
    return (
      <Screen>
        <Text style={{ color: "#FDF6E3", fontSize: 18 }}>Loading Family Forest…</Text>
      </Screen>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return <Redirect href="/(tabs)/home" />;
}
