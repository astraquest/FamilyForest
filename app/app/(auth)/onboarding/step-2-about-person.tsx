import { Alert, Image, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Button, Field, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";
import { useAuthStore } from "../../../src/stores/authStore";
import { useUIStore } from "../../../src/stores/uiStore";

export default function OnboardingAboutPerson() {
  const user = useAuthStore((state) => state.user);
  const onboarding = useUIStore((state) => state.onboarding);
  const updateOnboarding = useUIStore((state) => state.updateOnboarding);

  async function chooseAvatar() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo library access to add a profile image.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (!result.canceled && result.assets[0]?.uri) {
      updateOnboarding({ avatarUri: result.assets[0].uri });
    }
  }

  return (
    <Screen>
      <GlassCard style={{ marginTop: 24 }}>
        <SectionTitle
          eyebrow="Step 2"
          title="Your profile and the person."
          subtitle="We capture your account details and profile image here, then store them for your profile and future AI visual generation if you consent."
        />
        <Field
          label="Your full name"
          value={onboarding.accountFullName || user?.full_name || ""}
          onChangeText={(accountFullName) => updateOnboarding({ accountFullName })}
        />
        <Text style={{ color: "#C8B89A" }}>Account email: {user?.email ?? "Signed-in account"}</Text>
        <Field label="Country code" value={onboarding.countryCode} onChangeText={(countryCode) => updateOnboarding({ countryCode: countryCode.toUpperCase() })} />
        <Field
          label="Timezone offset"
          value={onboarding.timezoneOffset}
          onChangeText={(timezoneOffset) => updateOnboarding({ timezoneOffset })}
          placeholder="3"
        />
        <Button label={onboarding.avatarUri ? "Change profile image" : "Add profile image"} secondary onPress={chooseAvatar} />
        {onboarding.avatarUri ? (
          <View style={{ gap: 8 }}>
            <Image
              source={{ uri: onboarding.avatarUri }}
              style={{ width: 120, height: 120, borderRadius: 24, alignSelf: "center" }}
            />
            <Button
              label={onboarding.aiVisualConsent ? "AI visual consent enabled" : "Allow future AI visual generation"}
              secondary
              onPress={() => updateOnboarding({ aiVisualConsent: !onboarding.aiVisualConsent })}
            />
          </View>
        ) : null}
        <Field label="Subject name" value={onboarding.subjectName} onChangeText={(subjectName) => updateOnboarding({ subjectName })} />
        <Field label="Nickname" value={onboarding.nickname} onChangeText={(nickname) => updateOnboarding({ nickname })} />
        <Field label="Birth country" value={onboarding.birthCountry} onChangeText={(birthCountry) => updateOnboarding({ birthCountry })} />
        <Field label="Current country" value={onboarding.currentCountry} onChangeText={(currentCountry) => updateOnboarding({ currentCountry })} />
        <Button label={onboarding.isLiving ? "Living" : "Not living"} secondary onPress={() => updateOnboarding({ isLiving: !onboarding.isLiving })} />
        <Button label="Next" onPress={() => router.push("/(auth)/onboarding/step-3-tree-species")} />
      </GlassCard>
    </Screen>
  );
}
