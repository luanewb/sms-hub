import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

type Props = {
  icon: string;
  title: string;
  body: string;
};

export function EmptyState({ icon, title, body }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Text style={styles.iconText}>{icon.slice(0, 1).toUpperCase()}</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    padding: 24
  },
  iconText: {
    color: colors.accent,
    fontSize: 20,
    fontWeight: "900"
  },
  iconWrap: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 16,
    height: 48,
    justifyContent: "center",
    marginBottom: 12,
    width: 48
  },
  title: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 6
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  }
});
