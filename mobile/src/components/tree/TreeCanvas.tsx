import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { TREE_PART_TO_CATEGORY } from "../../domain/categories";
import { getSpeciesInfo } from "../../domain/species";
import { getGrowthStage } from "../../domain/stage";
import type { Category, Species, TreePart } from "../../domain/types";
import { color, font } from "../../theme/tokens";

const PART_CHIPS: Array<{ part: TreePart; label: string; category: Category }> = [
  { part: "roots", label: "Roots · Childhood", category: "Childhood" },
  { part: "trunk", label: "Trunk · Career", category: "Career" },
  { part: "bark", label: "Bark · Faith", category: "Faith" },
  { part: "branches", label: "Branches · Family", category: "Family" },
  { part: "leaves", label: "Leaves · Hobbies", category: "Hobbies" },
  { part: "flowers", label: "Flowers · Community", category: "Community" },
  { part: "fruit", label: "Fruit · Legacy", category: "Legacy" },
  { part: "crown", label: "Crown · Wisdom", category: "Wisdom" },
];

export function TreeCanvas({
  species,
  storyCount,
  isDry = false,
  interactive = true,
  compact = false,
  onSelectCategory,
}: {
  species: Species;
  storyCount: number;
  isDry?: boolean;
  interactive?: boolean;
  compact?: boolean;
  onSelectCategory?: (category: Category) => void;
}) {
  const speciesInfo = getSpeciesInfo(species);
  const stageInfo = getGrowthStage(storyCount);
  const reduceMotion = useReducedMotion();

  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(
      withSequence(
        withTiming(1.025, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [reduceMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const canopyFill = isDry ? color.dryLeaf : speciesInfo.canopyColor;
  const trunkFill = speciesInfo.trunkColor;
  const canopyScale = 0.65 + (stageInfo.stage - 1) * 0.1;

  const tapPart = (part: TreePart) => {
    if (!interactive || !onSelectCategory) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelectCategory(TREE_PART_TO_CATEGORY[part]);
  };

  const size = compact ? 196 : 276;

  return (
    <View style={styles.wrap}>
      <View style={[styles.canvasBox, { width: size, height: size }]}>
        <Animated.View style={[animStyle, { width: size, height: size }]}>
          <Svg viewBox="0 0 280 280" width={size} height={size}>
            {/* Night sky stars */}
            <Circle cx={42} cy={46} r={1.6} fill={color.sand} opacity={0.55} />
            <Circle cx={238} cy={62} r={1.8} fill={color.cream} opacity={0.5} />
            <Circle cx={206} cy={34} r={1.2} fill={color.sand} opacity={0.6} />

            {/* Ground shadow */}
            <Ellipse cx={140} cy={236} rx={92} ry={18} fill="#10212D" />
            <Ellipse cx={140} cy={234} rx={68} ry={11} fill="#152C3B" />

            {/* Stage 1: Seed pulsing orb */}
            {stageInfo.stage === 1 ? (
              <G onPress={() => tapPart("roots")}>
                <Circle cx={140} cy={176} r={34} fill={color.teal} opacity={0.22} />
                <Circle cx={140} cy={176} r={22} fill={color.tealLight} opacity={0.45} />
                <Circle cx={140} cy={176} r={12} fill={color.sand} />
                <Path
                  d="M140 162 C140 148, 152 142, 158 144 C154 154, 146 160, 140 162 Z"
                  fill={canopyFill}
                />
              </G>
            ) : (
              <G>
                {/* Child trees on stage >= 3 (tapping = Family) */}
                {stageInfo.stage >= 3 ? (
                  <G onPress={() => tapPart("branches")}>
                    <Rect x={48} y={204} width={6} height={24} rx={3} fill={trunkFill} />
                    <Circle cx={51} cy={196} r={14} fill={canopyFill} opacity={0.85} />
                    <Rect x={224} y={206} width={6} height={22} rx={3} fill={trunkFill} />
                    <Circle cx={227} cy={198} r={13} fill={canopyFill} opacity={0.85} />
                  </G>
                ) : null}

                {/* Roots (Childhood) */}
                <G onPress={() => tapPart("roots")}>
                  <Path
                    d="M126 220 C118 228, 108 232, 98 234 M136 222 C133 230, 128 236, 122 239 M146 222 C152 230, 160 234, 174 236"
                    stroke={trunkFill}
                    strokeWidth={6}
                    strokeLinecap="round"
                    fill="none"
                  />
                </G>

                {/* Trunk (Career) */}
                <G onPress={() => tapPart("trunk")}>
                  {species === "baobab" ? (
                    <Path
                      d="M120 226 C118 188, 122 152, 126 128 L154 128 C158 152, 162 188, 160 226 Z"
                      fill={trunkFill}
                    />
                  ) : species === "bamboo" ? (
                    <G>
                      <Rect x={126} y={118} width={8} height={108} rx={4} fill={trunkFill} />
                      <Rect x={138} y={110} width={8} height={116} rx={4} fill={trunkFill} />
                      <Rect x={150} y={122} width={8} height={104} rx={4} fill={trunkFill} />
                    </G>
                  ) : species === "coconut" ? (
                    <Path
                      d="M132 226 C128 190, 134 152, 148 118 L158 122 C146 154, 142 190, 146 226 Z"
                      fill={trunkFill}
                    />
                  ) : (
                    <Path
                      d="M128 226 L133 128 L147 128 L152 226 Z"
                      fill={trunkFill}
                    />
                  )}
                </G>

                {/* Bark grain (Faith) */}
                <G onPress={() => tapPart("bark")}>
                  <Path
                    d="M136 146 L135 178 M144 154 L145 196 M139 188 L139 212"
                    stroke="#3C291B"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    opacity={0.55}
                  />
                </G>

                {/* Branches (Family) */}
                <G onPress={() => tapPart("branches")}>
                  <Path
                    d="M136 144 C122 132, 108 126, 94 120 M144 142 C160 130, 174 124, 188 118"
                    stroke={trunkFill}
                    strokeWidth={7}
                    strokeLinecap="round"
                    fill="none"
                  />
                  {species === "mugumo" ? (
                    <Path
                      d="M104 128 L104 186 M176 126 L176 184"
                      stroke={trunkFill}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      opacity={0.7}
                    />
                  ) : null}
                </G>

                {/* Canopy / Leaves (Hobbies) */}
                <G
                  onPress={() => tapPart("leaves")}
                  transform={`translate(140, 108) scale(${canopyScale}) translate(-140, -108)`}
                >
                  {species === "acacia" || species === "fever" || species === "mgunga" ? (
                    <G>
                      <Ellipse cx={140} cy={102} rx={80} ry={22} fill={canopyFill} />
                      <Ellipse cx={106} cy={92} rx={42} ry={16} fill={canopyFill} opacity={0.9} />
                      <Ellipse cx={176} cy={92} rx={42} ry={16} fill={canopyFill} opacity={0.9} />
                    </G>
                  ) : species === "mvule" ? (
                    <Ellipse cx={140} cy={96} rx={44} ry={60} fill={canopyFill} />
                  ) : species === "coconut" ? (
                    <G>
                      <Path
                        d="M150 116 C122 98, 96 102, 78 122 M150 116 C126 84, 104 72, 86 78 M150 116 C176 92, 200 94, 218 116 M150 116 C176 80, 198 70, 214 78"
                        stroke={canopyFill}
                        strokeWidth={11}
                        strokeLinecap="round"
                        fill="none"
                      />
                    </G>
                  ) : (
                    <G>
                      <Circle cx={102} cy={112} r={34} fill={canopyFill} opacity={0.92} />
                      <Circle cx={178} cy={114} r={32} fill={canopyFill} opacity={0.92} />
                      <Circle cx={140} cy={90} r={42} fill={canopyFill} />
                    </G>
                  )}
                </G>

                {/* Crown (Wisdom) */}
                <G onPress={() => tapPart("crown")}>
                  <Circle cx={140} cy={70} r={22} fill={color.cream} opacity={0.14} />
                </G>

                {/* Flowers (Community) & Fruit (Legacy) */}
                {stageInfo.stage >= 3 ? (
                  <>
                    <G onPress={() => tapPart("flowers")}>
                      <Circle
                        cx={104}
                        cy={102}
                        r={5}
                        fill={species === "nandi" ? color.coral : color.sand}
                      />
                      <Circle
                        cx={176}
                        cy={96}
                        r={5}
                        fill={species === "nandi" ? color.coral : color.sand}
                      />
                    </G>
                    <G onPress={() => tapPart("fruit")}>
                      <Circle cx={126} cy={120} r={4.5} fill={color.orange} />
                      <Circle cx={158} cy={118} r={4.5} fill={color.orange} />
                    </G>
                  </>
                ) : null}

                {/* Dry falling leaves indicator */}
                {isDry ? (
                  <G>
                    <Ellipse cx={92} cy={166} rx={4} ry={2.2} fill={color.dryLeaf} />
                    <Ellipse cx={188} cy={176} rx={4} ry={2.2} fill={color.dryLeaf} />
                  </G>
                ) : null}
              </G>
            )}
          </Svg>
        </Animated.View>
      </View>

      <Text style={styles.caption}>
        {speciesInfo.name} · <Text style={{ color: color.sand }}>{stageInfo.label}</Text>
        {isDry ? <Text style={{ color: color.dryLeaf }}> · Needs watering</Text> : null}
      </Text>

      {interactive && !compact ? (
        <View style={styles.partsWrap}>
          <Text style={styles.partsHint}>Tap a part of the tree to open that chapter in Archive</Text>
          <View style={styles.partsGrid}>
            {PART_CHIPS.map((item) => (
              <Pressable
                key={item.part}
                onPress={() => tapPart(item.part)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.category} stories`}
                style={styles.partChip}
              >
                <Text style={styles.partChipText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    width: "100%",
  },
  canvasBox: {
    borderRadius: 24,
    backgroundColor: "#142735",
    borderWidth: 1,
    borderColor: "rgba(45, 79, 100, 0.7)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  caption: {
    marginTop: 10,
    fontFamily: font.uiSemi,
    fontSize: 12,
    color: color.mutedLight,
  },
  partsWrap: {
    marginTop: 12,
    width: "100%",
    alignItems: "center",
    gap: 8,
  },
  partsHint: {
    fontFamily: font.ui,
    fontSize: 11,
    color: color.mutedLight,
  },
  partsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
  },
  partChip: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#173040",
    borderWidth: 1,
    borderColor: color.surface,
    justifyContent: "center",
  },
  partChipText: {
    fontFamily: font.uiSemi,
    fontSize: 11,
    color: "#C8D8E0",
  },
});
