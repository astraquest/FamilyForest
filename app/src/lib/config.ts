import Constants from "expo-constants";

function inferApiUrl() {
  const extraUrl = Constants.expoConfig?.extra?.apiUrl as string | undefined;
  if (extraUrl && !extraUrl.includes("localhost")) {
    return extraUrl;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:4000`;
  }

  if (Constants.platform?.android) {
    return "http://10.0.2.2:4000";
  }

  return "http://localhost:4000";
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? inferApiUrl();
export const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? API_URL;
