import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/colors";
import { CATEGORY_MAP, type CategoryId } from "@/constants/categories";

export interface QuickStartProps {
  category: CategoryId;
  onPick: (starter: string) => void;
}

export function QuickStart({ category, onPick }: QuickStartProps) {
  const cat = CATEGORY_MAP[category];
  return (
    <View style={{ paddingHorizontal: 20 }}>
      <Text style={{ color: Colors.text.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: "700", marginBottom: 10 }}>
        QUICK STARTERS
      </Text>
      <View style={{ gap: 8 }}>
        {cat.starters.map((s, i) => (
          <Pressable
            key={i}
            onPress={() => onPick(s)}
            style={({ pressed }) => ({
              padding: 14,
              borderRadius: 14,
              backgroundColor: pressed ? Colors.surface2 : Colors.surface,
              borderWidth: 1,
              borderColor: Colors.border,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            })}
          >
            <Ionicons name="sparkles" size={16} color={Colors.primary} />
            <Text style={{ color: Colors.text.primary, fontSize: 14, flex: 1, lineHeight: 19 }}>
              {s}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
