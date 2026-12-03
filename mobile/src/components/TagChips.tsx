import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ServiceTag } from "../features/bounty/bountyRepository";
import type { AppColors } from "../theme";

// Glyphs for icon names used by the catalog. Tags and their labels come from Supabase.
const tagIcons = new Map([
  ["book-open", "📖"], ["calendar", "📅"], ["car", "🚗"], ["house", "⌂"],
  ["laptop", "💻"], ["mountain", "⛰"], ["package", "📦"], ["palette", "🎨"],
  ["paw-print", "🐾"], ["settings", "⚙"], ["sparkles", "✦"], ["wrench", "🔧"],
]);

export function TagChips({ tags, colors, selectedIds = [], action, onToggle }: {
  tags: ServiceTag[];
  colors: AppColors;
  selectedIds?: number[];
  action?: "Remove";
  onToggle?: (id: number) => void;
}) {
  if (!tags.length) return null;

  return <View style={styles.row}>
    {tags.map((tag) => {
      const selected = selectedIds.includes(tag.tag_id);
      const accent = tag.color && /^#[\da-f]{6}$/i.test(tag.color) ? tag.color : colors.accent;
      const icon = tag.icon_name && (tagIcons.get(tag.icon_name) ??
        (/^\p{Extended_Pictographic}\uFE0F?$/u.test(tag.icon_name) ? tag.icon_name : null));
      const style = [styles.chip, {
        borderColor: selected ? colors.accent : colors.line,
        backgroundColor: selected ? colors.accentSoft : colors.surface,
      }];
      const content = <>
        {icon ? <Text accessible={false} style={{ color: accent }}>{icon}</Text> : <View style={[styles.dot, { backgroundColor: accent }]} />}
        <Text style={{ color: colors.text }}>{tag.tag_name}{action ? " ×" : ""}</Text>
      </>;
      return onToggle ? <Pressable key={tag.tag_id}
        accessibilityRole={action ? "button" : "checkbox"}
        accessibilityLabel={action ? `Remove ${tag.tag_name} filter` : tag.tag_name}
        accessibilityState={action ? undefined : { checked: selected }}
        onPress={() => onToggle(tag.tag_id)} style={[style, styles.touch]}>{content}</Pressable> :
        <View key={tag.tag_id} style={style}>{content}</View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, maxWidth: "100%" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  touch: { minHeight: 44, minWidth: 44 },
});
