import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../../src/lib/api";

export default function FigurePlayerRedirect() {
  const params = useLocalSearchParams<{ figureId: string }>();

  useEffect(() => {
    async function routeToPlayer() {
      const media = await apiRequest<any[]>(`/api/trees/${params.figureId}/media?privacy=public`);
      const first = media[0];
      if (first) {
        router.replace({
          pathname: "/(tabs)/player/[mediaId]",
          params: { mediaId: first.id, treeId: params.figureId },
        });
        return;
      }

      router.replace({
        pathname: "/(tabs)/browse/[figureId]",
        params,
      });
    }

    void routeToPlayer();
  }, [params.figureId]);

  return null;
}
