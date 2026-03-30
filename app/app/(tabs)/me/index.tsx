import { router } from "expo-router";
import { Button, Screen } from "../../../src/components/ui";
import { ProfilePanel } from "../../../src/components/ProfilePanel";
import { apiRequest } from "../../../src/lib/api";
import { disconnectSocket } from "../../../src/lib/socket";
import { useAuthStore } from "../../../src/stores/authStore";

export default function MeScreen() {
  return (
    <Screen>
      <ProfilePanel />
      <Button
        label="Sign out"
        secondary
        onPress={async () => {
          const refreshToken = useAuthStore.getState().refreshToken;
          if (refreshToken) {
            try {
              await apiRequest("/api/auth/logout", {
                method: "POST",
                body: JSON.stringify({ refresh_token: refreshToken }),
              });
            } catch {}
          }
          disconnectSocket();
          useAuthStore.getState().clearSession();
          router.replace("/(auth)/welcome");
        }}
      />
    </Screen>
  );
}
