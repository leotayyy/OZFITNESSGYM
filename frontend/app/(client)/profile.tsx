import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "2-digit" });
}

export default function Profile() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}>
        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.full_name?.charAt(0).toUpperCase() || "U"}</Text>
          </View>
          <Text style={styles.name}>{user?.full_name || user?.username}</Text>
          <Text style={styles.username}>@{user?.username}</Text>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>MEMBRESÍA ACTIVA</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>MI MEMBRESÍA</Text>
          <View style={styles.row}>
            <Ionicons name="card" size={18} color={colors.red} />
            <Text style={styles.rowLabel}>Tipo</Text>
            <Text style={styles.rowValue}>{user?.membership_type?.toUpperCase() || "—"}</Text>
          </View>
          <View style={styles.row}>
            <Ionicons name="calendar" size={18} color={colors.red} />
            <Text style={styles.rowLabel}>Vence</Text>
            <Text style={styles.rowValue}>{formatDate(user?.membership_expiration_date)}</Text>
          </View>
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
  heroCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: "center", borderWidth: 1, borderColor: colors.borderSubtle, marginBottom: spacing.md },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.redGlow, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.red },
  avatarText: { color: colors.red, fontWeight: "900", fontSize: 34 },
  name: { color: colors.textPrimary, fontSize: 22, fontWeight: "900", marginTop: spacing.md },
  username: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(52,199,89,0.15)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginTop: spacing.md },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  statusText: { color: colors.green, fontSize: 10, letterSpacing: 1.2, fontWeight: "900" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.borderSubtle, marginBottom: spacing.md },
  sectionLabel: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.5, fontWeight: "700", marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  rowLabel: { flex: 1, color: colors.textPrimary, fontSize: 14 },
  rowValue: { color: colors.textSecondary, fontSize: 14, fontWeight: "700" },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "rgba(255,59,48,0.1)", padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.red, marginTop: spacing.lg },
  logoutText: { color: colors.red, fontWeight: "900", letterSpacing: 1.2 },
});
