import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Colors } from "@/constants/colors";
import { CATEGORIES, type Category, type CategoryId } from "@/constants/categories";

export interface CategoryPickerProps {
  value?: CategoryId | null;
  onChange?: (id: CategoryId) => void;
  compact?: boolean;
}

export function CategoryPicker({ value, onChange, compact }: CategoryPickerProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 10, paddingVertical: 4 }}
    >
      {CATEGORIES.map((c) => (
        <CategoryChip
          key={c.id}
          category={c}
          selected={value === c.id}
          compact={compact}
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            onChange?.(c.id);
          }}
        />
      ))}
    </ScrollView>
  );
}

function CategoryChip({
  category,
  selected,
  onPress,
  compact,
}: {
  category: Category;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: compact ? 12 : 14,
          paddingVertical: compact ? 8 : 10,
          borderRadius: 999,
          backgroundColor: selected
            ? Colors.withAlpha(category.color, 0.22)
            : Colors.surface,
          borderWidth: 1,
          borderColor: selected ? category.color : Colors.border,
        }}
      >
        <Text style={{ fontSize: compact ? 14 : 16 }}>{category.emoji}</Text>
        <Text
          style={{
            color: selected ? "#FFFFFF" : Colors.text.secondary,
            fontWeight: "600",
            fontSize: compact ? 12 : 13,
            letterSpacing: 0.2,
          }}
        >
          {category.label}
        </Text>
      </View>
    </Pressable>
  );
}
