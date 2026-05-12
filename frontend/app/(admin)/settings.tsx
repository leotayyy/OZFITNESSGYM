import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

export default function Settings() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  const Item = ({ icon, label, value }: any) => (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.red} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}>
        <Text style={styles.title}>AJUSTES</Text>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>CUENTA</Text>
          <Item icon="person" label="Usuario" value={user?.username} />
          <Item icon="shield-checkmark" label="Rol" value={user?.role?.toUpperCase()} />
          <Item icon="business" label="Gimnasio" value="Oz Fitness Gym" />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>ACERCA DE</Text>
          <Item icon="information-circle" label="Versión" value="1.0.0" />
          <Item icon="code-slash" label="Build" value="Production" />
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} testID="logout-button">
          <Ionicons name="log-out" size={20} color={colors.red} />
          <Text style={styles.logoutText}>CERRAR SESIÓN</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: "900", letterSpacing: -0.5, marginBottom: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.borderSubtle, marginBottom: spacing.md },
  sectionLabel: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.5, fontWeight: "700", marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  rowLabel: { flex: 1, color: colors.textPrimary, fontSize: 14 },
  rowValue: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "rgba(255,59,48,0.1)", padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.red, marginTop: spacing.lg },
  logoutText: { color: colors.red, fontWeight: "900", letterSpacing: 1.2 },
});
