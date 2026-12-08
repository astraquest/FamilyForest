import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  useFonts as usePlayfairFonts,
} from "@expo-google-fonts/playfair-display";
import {
  CrimsonPro_400Regular_Italic,
  CrimsonPro_600SemiBold_Italic,
  useFonts as useCrimsonFonts,
} from "@expo-google-fonts/crimson-pro";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  useFonts as useDmSansFonts,
} from "@expo-google-fonts/dm-sans";
import { X } from "lucide-react-native";
import { apiFetch, refreshAccessTokenSingleFlight } from "../src/api/client";
import { useMe } from "../src/api/hooks";
import { useSessionStore } from "../src/stores/session";
import { useUiStore } from "../src/stores/ui";
import { CelebrationOverlay } from "../src/components/ui/CelebrationOverlay";
import { ProfileSheets } from "../src/components/sheets/ProfileSheets";
import { color, font } from "../src/theme/tokens";

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
});

function RootShell() {
  const router = useRouter();
  const segments = useSegments();

  const accessToken = useSessionStore((s) => s.accessToken);
  const bootstrapped = useSessionStore((s) => s.bootstrapped);
  const hydrate = useSessionStore((s) => s.hydrate);
  const setBootstrapped = useSessionStore((s) => s.setBootstrapped);

  const profileSheetOpen = useUiStore((s) => s.profileSheetOpen);
  const setProfileSheetOpen = useUiStore((s) => s.setProfileSheetOpen);
  const onboardingActive = useUiStore((s) => s.onboardingActive);
  const setOnboardingActive = useUiStore((s) => s.setOnboardingActive);
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  const { data: me, isLoading } = useMe();

  // Hydrate SecureStore tokens + deviceId on cold start
  useEffect(() => {
    let active = true;
    async function boot() {
      const { access, refresh } = await hydrate();
      if (!access && refresh) {
        await refreshAccessTokenSingleFlight();
      }
      if (active) setBootstrapped(true);
    }
    void boot();
    return () => {
      active = false;
    };
  }, [hydrate, setBootstrapped]);

  // Sync device timezone offset for accurate watering streaks (§4.4)
  useEffect(() => {
    if (!accessToken || !me) return;
    const tzOffset = -new Date().getTimezoneOffset();
    if (me.user.tz_offset !== tzOffset) {
      void apiFetch("/api/me/device", {
        method: "PUT",
        body: JSON.stringify({ tz_offset: tzOffset }),
      }).catch(() => {});
    }
  }, [accessToken, me]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 3500);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  // Keep onboarding active through Step 5 Sprout celebration
  useEffect(() => {
    if (!accessToken) {
      setOnboardingActive(false);
    } else if (me && !me.tree) {
      setOnboardingActive(true);
    }
  }, [accessToken, me, setOnboardingActive]);

  // PRD v2.0 §7 Session Gate
  useEffect(() => {
    if (!bootstrapped) return;
    const rootSegment = segments[0];
    if (rootSegment === "join") return;

    if (!accessToken) {
      if (rootSegment !== "(auth)") {
        router.replace("/(auth)/welcome");
      }
      return;
    }

    if (isLoading && !me) return;

    if (me && (!me.tree || onboardingActive)) {
      if (rootSegment !== "(onboarding)") {
        router.replace("/(onboarding)/who");
      }
      return;
    }

    if (me?.tree && (rootSegment === "(auth)" || rootSegment === "(onboarding)" || !rootSegment)) {
      router.replace("/(tabs)");
    }
  }, [accessToken, bootstrapped, isLoading, me, onboardingActive, router, segments]);

  if (!bootstrapped) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={color.tealLight} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.bg },
          animation: "fade",
        }}
      />

      <CelebrationOverlay />

      {me ? (
        <ProfileSheets
          open={profileSheetOpen}
          me={me}
          onClose={() => setProfileSheetOpen(false)}
        />
      ) : null}

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast.message}</Text>
          <Pressable
            onPress={clearToast}
            accessibilityLabel="Dismiss notification"
            style={{ padding: 4 }}
          >
            <X size={16} color={color.mutedLight} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [playfairLoaded] = usePlayfairFonts({
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });
  const [crimsonLoaded] = useCrimsonFonts({
    CrimsonPro_400Regular_Italic,
    CrimsonPro_600SemiBold_Italic,
  });
  const [dmLoaded] = useDmSansFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  const fontsReady = playfairLoaded && crimsonLoaded && dmLoaded;

  useEffect(() => {
    if (fontsReady) {
      void SplashScreen.hideAsync();
    }
  }, [fontsReady]);

  if (!fontsReady) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={color.tealLight} size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <RootShell />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.bg,
  },
  splash: {
    flex: 1,
    backgroundColor: color.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 92,
    borderRadius: 14,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.tealLight,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  toastText: {
    flex: 1,
    fontFamily: font.uiMedium,
    fontSize: 13,
    color: color.cream,
  },
});
