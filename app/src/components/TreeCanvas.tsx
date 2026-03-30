import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Canvas, Circle, Group, Line, Oval, Rect, RoundedRect } from "@shopify/react-native-skia";
import { C, FONTS, getTreeStage } from "../theme";

function speciesCanopyColor(species: string) {
  if (species === "jacaranda") return "#8BB4E8";
  if (species === "acacia") return "#7DC171";
  return "#6BBF59";
}

export function TreeCanvas({
  storyCount,
  species,
}: {
  storyCount: number;
  species: string;
}) {
  const breathe = useSharedValue(1);

  useEffect(() => {
    breathe.value = withRepeat(
      withSequence(withTiming(1.025, { duration: 2000 }), withTiming(1, { duration: 2000 })),
      -1,
      true,
    );
  }, [breathe]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathe.value }],
  }));

  const stage = getTreeStage(storyCount);
  const canopyScale = Math.min(1.35, 0.6 + storyCount / 55);
  const fruitCount = storyCount > 35 ? Math.min(8, Math.floor(storyCount / 10)) : 0;

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.canvasWrap, animatedStyle]}>
        <Canvas style={styles.canvas}>
          <Rect x={0} y={0} width={320} height={320} color="#173040" />
          <Oval x={70} y={235} width={180} height={50} color="#10222e" />
          <RoundedRect x={145} y={120} width={30} height={140} r={16} color="#7A5234" />
          <Line p1={{ x: 160, y: 150 }} p2={{ x: 120, y: 110 }} color="#7A5234" strokeWidth={12} />
          <Line p1={{ x: 160, y: 145 }} p2={{ x: 208, y: 105 }} color="#7A5234" strokeWidth={11} />
          <Group transform={[{ scale: canopyScale }, { translateX: -160 * (canopyScale - 1) }, { translateY: -85 * (canopyScale - 1) }]}>
            <Circle cx={160} cy={96} r={62} color={speciesCanopyColor(species)} />
            <Circle cx={118} cy={116} r={38} color={speciesCanopyColor(species)} />
            <Circle cx={208} cy={118} r={34} color={speciesCanopyColor(species)} />
            {species === "jacaranda" ? <Circle cx={160} cy={84} r={18} color="#C9B0FF" /> : null}
            {species === "acacia" ? <Oval x={88} y={85} width={150} height={52} color="#8FD07D" /> : null}
          </Group>
          {Array.from({ length: fruitCount }).map((_, index) => (
            <Circle
              key={index}
              cx={118 + index * 18}
              cy={150 + (index % 2) * 16}
              r={6}
              color={species === "jacaranda" ? C.sand : C.orange}
            />
          ))}
        </Canvas>
      </Animated.View>
      <Text style={styles.caption}>
        {species} • {stage.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    gap: 10,
  },
  canvasWrap: {
    borderRadius: 24,
    overflow: "hidden",
  },
  canvas: {
    width: 320,
    height: 320,
  },
  caption: {
    color: C.creamMuted,
    fontFamily: FONTS.ui,
    fontSize: 13,
    textTransform: "capitalize",
  },
});
