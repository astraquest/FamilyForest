import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#173040",
          borderTopWidth: 0,
        },
        tabBarActiveTintColor: "#E9C46A",
        tabBarInactiveTintColor: "#7AAABB",
      }}
    >
      <Tabs.Screen name="home" options={{ title: "My Tree", tabBarIcon: () => "🌳" }} />
      <Tabs.Screen name="archive" options={{ title: "Archive", tabBarIcon: () => "📖" }} />
      <Tabs.Screen name="browse" options={{ title: "Browse", tabBarIcon: () => "🌍" }} />
      <Tabs.Screen name="me" options={{ title: "Me", tabBarIcon: () => "😊" }} />
      <Tabs.Screen name="capture" options={{ href: null }} />
      <Tabs.Screen name="story-done" options={{ href: null }} />
      <Tabs.Screen name="archive/[storyId]" options={{ href: null }} />
      <Tabs.Screen name="chat" options={{ href: null }} />
      <Tabs.Screen name="invite" options={{ href: null }} />
      <Tabs.Screen name="generate" options={{ href: null }} />
      <Tabs.Screen name="player/[mediaId]" options={{ href: null }} />
      <Tabs.Screen name="browse/[figureId]" options={{ href: null }} />
      <Tabs.Screen name="browse/[figureId]/generate" options={{ href: null }} />
      <Tabs.Screen name="browse/[figureId]/player" options={{ href: null }} />
    </Tabs>
  );
}
