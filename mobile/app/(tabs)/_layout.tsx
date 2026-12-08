import { View } from "react-native";
import { Tabs } from "expo-router";
import { BookOpen, Globe2, Sprout, UserCircle2 } from "lucide-react-native";
import { useUiStore } from "../../src/stores/ui";
import { color, FEATURE_FLAGS, font } from "../../src/theme/tokens";

function TabIcon({
  focused,
  icon,
}: {
  focused: boolean;
  icon: React.ReactNode;
}) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", width: 52 }}>
      {focused ? (
        <View
          style={{
            position: "absolute",
            top: -10,
            width: 32,
            height: 3,
            borderRadius: 99,
            backgroundColor: color.teal,
          }}
        />
      ) : null}
      <View style={{ transform: [{ translateY: focused ? -2 : 0 }] }}>{icon}</View>
    </View>
  );
}

export default function TabsLayout() {
  const setProfileSheetOpen = useUiStore((s) => s.setProfileSheetOpen);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: color.tabBg,
          borderTopColor: color.surface,
          borderTopWidth: 1,
          height: 68,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: color.cream,
        tabBarInactiveTintColor: color.mutedLight,
        tabBarLabelStyle: {
          fontFamily: font.uiSemi,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "My Tree",
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon focused={focused} icon={<Sprout size={21} color={focused ? color.tealLight : c} />} />
          ),
        }}
      />
      <Tabs.Screen
        name="archive"
        options={{
          title: "Archive",
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon focused={focused} icon={<BookOpen size={21} color={focused ? color.tealLight : c} />} />
          ),
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: "Browse",
          href: FEATURE_FLAGS.publicFiguresEnabled ? undefined : null,
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon focused={focused} icon={<Globe2 size={21} color={focused ? color.tealLight : c} />} />
          ),
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: "Me",
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon
              focused={focused}
              icon={<UserCircle2 size={21} color={focused ? color.tealLight : c} />}
            />
          ),
        }}
        listeners={{
          tabPress: (e) => {
            // PRD v2.0 §3 & §7 — Me opens Profile Glass Sheet over current tab, not a route
            e.preventDefault();
            setProfileSheetOpen(true);
          },
        }}
      />
    </Tabs>
  );
}
