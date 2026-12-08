import { ActivityIndicator, View } from "react-native";
import { color } from "../src/theme/tokens";

export default function IndexGate() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: color.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ActivityIndicator color={color.tealLight} />
    </View>
  );
}
