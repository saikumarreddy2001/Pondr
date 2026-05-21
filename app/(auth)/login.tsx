import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { Colors } from "@/constants/colors";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View style={{ paddingHorizontal: 22, paddingTop: 10 }}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color={Colors.text.primary} />
          </Pressable>
        </View>

        <View style={{ flex: 1, padding: 24, justifyContent: "center", gap: 8 }}>
          <LinearGradient
            colors={Colors.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Text style={{ color: "#FFF", fontSize: 26, fontWeight: "900" }}>C</Text>
          </LinearGradient>

          <Text style={{ color: Colors.text.primary, fontSize: 30, fontWeight: "800", letterSpacing: -0.4 }}>
            Welcome back.
          </Text>
          <Text style={{ color: Colors.text.secondary, fontSize: 15, marginBottom: 22 }}>
            Pick up where you left off. Your thinking partner is ready.
          </Text>

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@domain.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
          />

          {error ? (
            <Text style={{ color: Colors.danger, fontSize: 13, marginTop: 4 }}>{error}</Text>
          ) : null}

          <View style={{ marginTop: 18 }}>
            <Button
              label="Sign in"
              size="xl"
              fullWidth
              loading={loading}
              onPress={handleSubmit}
            />
          </View>

          <Pressable onPress={() => router.push("/(auth)/signup")} hitSlop={10} style={{ marginTop: 18 }}>
            <Text style={{ color: Colors.text.secondary, textAlign: "center", fontSize: 14 }}>
              New here?{" "}
              <Text style={{ color: Colors.text.primary, fontWeight: "700" }}>Create an account</Text>
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  ...props
}: {
  label: string;
} & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6, marginTop: 12 }}>
      <Text style={{ color: Colors.text.secondary, fontSize: 12, letterSpacing: 1.1, fontWeight: "700" }}>
        {label.toUpperCase()}
      </Text>
      <TextInput
        placeholderTextColor={Colors.text.muted}
        style={{
          backgroundColor: Colors.surface,
          borderWidth: 1,
          borderColor: Colors.border,
          paddingHorizontal: 14,
          paddingVertical: 13,
          borderRadius: 12,
          color: Colors.text.primary,
          fontSize: 15,
        }}
        {...props}
      />
    </View>
  );
}
