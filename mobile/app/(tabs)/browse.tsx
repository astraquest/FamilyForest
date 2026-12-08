import { View } from "react-native";
import { color } from "../../src/theme/tokens";

/**
 * PRD v2.0 §11 & §12 — Browse tab is hidden behind FEATURE_FLAGS.publicFiguresEnabled = false.
 */
export default function BrowsePlaceholder() {
  return <View style={{ flex: 1, backgroundColor: color.bg }} />;
}
