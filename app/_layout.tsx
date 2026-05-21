import "react-native-url-polyfill/auto";
import "react-native-gesture-handler";
import "react-native-reanimated";

import React, { useEffect } from "react";
import { View, ActivityIndicator, Text, ScrollView, Platform } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { Colors } from "@/constants/colors";
import { useAuth } from "@/hooks/useAuth";
import { configureAudio } from "@/services/elevenlabs";
import { migrateLegacyStorageKeys } from "@/services/session";

interface ErrorBoundaryState {
  error: Error | null;
  componentStack: string | null;
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, componentStack: null };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    this.setState({ componentStack: info.componentStack ?? null });
    if (typeof console !== "undefined") {
      console.error("[RootErrorBoundary] caught:", error);
      if (info.componentStack) {
        console.error("[RootErrorBoundary] component stack:", info.componentStack);
      }
    }
  }

  render() {
    if (this.state.error) {
      const message = this.state.error.message ?? String(this.state.error);
      const stack = this.state.error.stack ?? "";
      const compStack = this.state.componentStack ?? "";
      return (
        <ScrollView
          style={{ flex: 1, backgroundColor: "#0A0A0F" }}
          contentContainerStyle={{ padding: 20, paddingTop: 60 }}
        >
          <Text style={{ color: "#F87171", fontSize: 22, fontWeight: "800", marginBottom: 12 }}>
            Pondr crashed at startup
          </Text>
          <Text style={{ color: "#E5E5F0", fontSize: 13, marginBottom: 16 }}>
            Platform: {Platform.OS}. The error below is what would normally show a white
            screen. Copy it and share it with the dev — it's the exact crash.
          </Text>
          <Text style={{ color: "#F87171", fontSize: 14, fontWeight: "700", marginBottom: 6 }}>
            Error message
          </Text>
          <Text
            style={{
              color: "#FBBF24",
              fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
              fontSize: 13,
              marginBottom: 18,
            }}
          >
            {message}
          </Text>
          {stack ? (
            <>
              <Text style={{ color: "#F87171", fontSize: 14, fontWeight: "700", marginBottom: 6 }}>
                Stack
              </Text>
              <Text
                style={{
                  color: "#A78BFA",
                  fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                  fontSize: 11,
                  marginBottom: 18,
                }}
              >
                {stack}
              </Text>
            </>
          ) : null}
          {compStack ? (
            <>
              <Text style={{ color: "#F87171", fontSize: 14, fontWeight: "700", marginBottom: 6 }}>
                Component stack
              </Text>
              <Text
                style={{
                  color: "#7C3AED",
                  fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                  fontSize: 11,
                }}
              >
                {compStack}
              </Text>
            </>
          ) : null}
        </ScrollView>
      );
    }
    return <>{this.props.children}</>;
  }
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { ready, userId } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    const first = segments[0] as string | undefined;
    const inAuthGroup = first === "(auth)";
    if (!userId && !inAuthGroup) {
      router.replace("/(auth)/welcome");
    } else if (userId && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [ready, userId, segments, router]);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={Colors.primary} />
        <Text style={{ color: Colors.text.muted, marginTop: 12, fontSize: 12 }}>
          Loading…
        </Text>
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    migrateLegacyStorageKeys().catch(() => undefined);
    configureAudio().catch(() => undefined);
  }, []);

  return (
    <RootErrorBoundary>
      <SafeAreaProvider>
        <GestureHandlerRootView
          style={{ flex: 1, backgroundColor: Colors.background }}
        >
          <StatusBar style="light" />
          <AuthGate>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.background },
                animation: "fade",
              }}
            >
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="session/[id]"
                options={{
                  presentation: "card",
                  animation: "slide_from_right",
                }}
              />
            </Stack>
          </AuthGate>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </RootErrorBoundary>
  );
}
