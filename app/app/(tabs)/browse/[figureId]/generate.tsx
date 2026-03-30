import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";

export default function FigureGenerateRedirect() {
  const params = useLocalSearchParams<{ figureId: string }>();

  useEffect(() => {
    router.replace({
      pathname: "/(tabs)/generate",
      params: { treeId: params.figureId },
    });
  }, [params.figureId]);

  return null;
}
