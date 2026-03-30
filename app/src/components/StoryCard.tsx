import { Pressable, StyleSheet, Text, View } from "react-native";
import { GlassCard, Pill } from "./ui";
import { C, FONTS } from "../theme";

type StoryCardProps = {
  title: string;
  content: string;
  category?: string | null;
  status: string;
  onPress?: () => void;
};

export function StoryCard({ title, content, category, status, onPress }: StoryCardProps) {
  return (
    <Pressable onPress={onPress}>
      <GlassCard>
        <View style={styles.row}>
          <Text style={styles.title}>{title}</Text>
          <Pill label={status} active={status === "complete"} />
        </View>
        {category ? <Text style={styles.category}>{category}</Text> : null}
        <Text style={styles.content}>{content}</Text>
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    flex: 1,
    color: C.cream,
    fontFamily: FONTS.display,
    fontSize: 19,
  },
  category: {
    color: C.sand,
    fontFamily: FONTS.ui,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  content: {
    color: C.creamMuted,
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 22,
  },
});
