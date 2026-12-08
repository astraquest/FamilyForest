import { View } from "react-native";
import { color } from "../../src/theme/tokens";

/**
 * PRD v2.0 §3 & §7 — Me tab press is intercepted in _layout.tsx to open ProfileSheets modal.
 */
export default function MeTabPlaceholder() {
  return <View style={{ flex: 1, backgroundColor: color.bg }} />;
}
