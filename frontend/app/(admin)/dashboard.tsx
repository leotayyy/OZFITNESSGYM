import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { useAuth } from "../../src/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

type Stats = {
  active_members: number;
  expired_members: number;
  total_routines: number;
  weekly_activity: number;
  total_members: number;
};

const StatCard = ({ icon, label, value, color }: any) => (
  <View style={[styles.statCard, { borderLeftColor: color }]} testID={`stat-${label}`}>
    <Ionicons name={icon} size={22} color={color} />
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/dashboard/stats");
      setStats(data);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.hello}>Hola, {user?.full_name || "Recepcionista"}</Text>
            <Text style={styles.title}>PANEL DE CONTROL</Text>
          </View>
          <View style={styles.badge}><Text style={styles.badgeText}>ADMIN</Text></View>
        </View>

        {!stats ? (
          <ActivityIndicator color={colors.red} style={{ marginTop: 60 }} />
        ) : (
          <>
            <View style={styles.grid}>
              <StatCard icon="flash" label="ACTIVOS" value={stats.active_members} color={colors.green} />
              <StatCard icon="alert-circle" label="VENCIDOS" value={stats.expired_members} color={colors.red} />
              <StatCard icon="barbell" label="RUTINAS" value={stats.total_routines} color={colors.amber} />
              <StatCard icon="trending-up" label="SEMANAL" value={stats.weekly_activity} color="#5AC8FA" />
            </View>

            <View style={styles.summary}>
              <Text style={styles.sectionTitle}>RESUMEN</Text>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Total miembros</Text>
                <Text style={styles.rowValue}>{stats.total_members}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Tasa de retención</Text>
                <Text style={[styles.rowValue, { color: colors.green }]}>
                  {stats.total_members > 0
                    ? `${Math.round((stats.active_members / stats.total_members) * 100)}%`
                    : "—"}
                </Text>
              </View>
              <View style={[styles.row, { borderBottomWidth: 0 }]}>
                <Text style={styles.rowLabel}>Nuevos esta semana</Text>
                <Text style={styles.rowValue}>{stats.weekly_activity}</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.md, paddingBottom: 80 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.lg },
  hello: { color: colors.textSecondary, fontSize: 13 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: "900", letterSpacing: -0.5 },
  badge: { backgroundColor: colors.red, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.sm },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.lg },
  statCard: {
    width: "47%", flexGrow: 1, backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md, padding: spacing.md, borderLeftWidth: 3, gap: 8,
  },
  statValue: { color: colors.textPrimary, fontSize: 32, fontWeight: "900", letterSpacing: -1 },
  statLabel: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.2, fontWeight: "700" },
  summary: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.borderSubtle },
  sectionTitle: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.5, fontWeight: "700", marginBottom: spacing.md },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  rowLabel: { color: colors.textSecondary, fontSize: 14 },
  rowValue: { color: colors.textPrimary, fontSize: 16, fontWeight: "700" },
});
