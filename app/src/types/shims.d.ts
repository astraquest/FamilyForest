declare namespace JSX {
  interface IntrinsicAttributes {
    key?: any;
  }

  interface Element {}

  interface ElementChildrenAttribute {
    children: {};
  }

  interface IntrinsicElements {
    [elemName: string]: any;
  }
}

declare module "react" {
  export type ReactNode = any;
  export type ReactElement = any;
  export type PropsWithChildren<T = {}> = T & { children?: ReactNode };
  export function useState<T = any>(initialState: T): [T, (value: any) => void];
  export function useEffect(effect: any, deps?: any[]): void;
  export function useMemo<T = any>(factory: () => T, deps?: any[]): T;
  export function useCallback<T extends (...args: any[]) => any>(callback: T, deps?: any[]): T;
  const React: any;
  export default React;
}

declare module "react-native" {
  export const Alert: any;
  export const Image: any;
  export const Linking: any;
  export const Modal: any;
  export const Pressable: any;
  export const ScrollView: any;
  export const StyleSheet: any;
  export const Text: any;
  export const TextInput: any;
  export const View: any;
}

declare module "expo-status-bar" {
  export const StatusBar: any;
}

declare module "expo-router" {
  export const Redirect: any;
  export const Stack: any;
  export const Tabs: any;
  export const router: any;
  export function useLocalSearchParams<T = any>(): T;
}

declare module "@react-navigation/native" {
  export function useFocusEffect(effect: any): void;
}

declare module "react-native-gesture-handler" {
  export const GestureHandlerRootView: any;
}

declare module "react-native-reanimated" {
  export const useAnimatedStyle: any;
  export const useSharedValue: any;
  export const withRepeat: any;
  export const withSequence: any;
  export const withTiming: any;
  const Animated: any;
  export default Animated;
}

declare module "@shopify/react-native-skia" {
  export const Canvas: any;
  export const Circle: any;
  export const Group: any;
  export const Line: any;
  export const Oval: any;
  export const Rect: any;
  export const RoundedRect: any;
}

declare module "expo-blur" {
  export const BlurView: any;
}

declare module "expo-linear-gradient" {
  export const LinearGradient: any;
}

declare module "expo-image-picker" {
  export const requestMediaLibraryPermissionsAsync: any;
  export const launchImageLibraryAsync: any;
}

declare module "@react-native-async-storage/async-storage" {
  const AsyncStorage: any;
  export default AsyncStorage;
}

declare module "expo-constants" {
  const Constants: any;
  export default Constants;
}

declare module "socket.io-client" {
  export type Socket = any;
  export function io(...args: any[]): any;
}
