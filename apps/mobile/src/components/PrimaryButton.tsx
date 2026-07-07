import { Pressable, StyleSheet, Text, ViewStyle } from "react-native";
import { colors } from "../theme";

type Props = {
  label: string;
  icon?: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "secondary" | "danger";
  style?: ViewStyle;
};

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  tone = "primary",
  style
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[tone],
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style
      ]}
    >
      {icon ? (
        <Text style={[styles.icon, tone !== "primary" && styles.secondaryLabel]}>
          {icon.slice(0, 1).toUpperCase()}
        </Text>
      ) : null}
      <Text style={[styles.label, tone !== "primary" && styles.secondaryLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: 14,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 18
  },
  primary: {
    backgroundColor: colors.accent
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1
  },
  disabled: {
    opacity: 0.45
  },
  pressed: {
    transform: [{ translateY: 1 }]
  },
  label: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800"
  },
  icon: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "900"
  },
  secondaryLabel: {
    color: colors.ink
  }
});
