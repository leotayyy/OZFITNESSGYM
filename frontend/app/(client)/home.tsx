import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ImageBackground,
  RefreshControl, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { useAuth } from "../../src/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

type Routine = {
  id: string; name: string; description?: string;
  level: string; split: string; image_url?: string; exercises: any[];
};

const LEVELS = ["All", "Beginner", "Intermediate", "Advanced"];

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [level, setLevel] = useState<string>("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/routines");
      setRoutines(data);
    } catch {}
  }, []);

  useEffect(() => { load().then(() => setLoading(false)); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const filtered = level === "All" ? routines : routines.filter(r => r.level === level);
  // Group by split
  const grouped: Record<string, Routine[]> = {};
  filtered.forEach(r => {
    grouped[r.split] = grouped[r.split] || [];
    grouped[r.split].push(r);
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} />}
        contentContainerStyle={{ paddingBottom: 80 }}
      >
        <View style={styles.heroBanner}>
          <ImageBackground
            source={{ uri: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1200" }}
            style={styles.heroImg}
            imageStyle={{ borderRadius: radius.lg }}
          >
            <View style={styles.heroOverlay} />
            <View style={styles.heroContent}>
              <Text style={styles.heroEyebrow}>OZ FITNESS GYM</Text>
              <Text style={styles.heroBigTitle}>FORJA{"\n"}TU MEJOR VERSIÓN</Text>
              <View style={styles.heroDivider} />
            </View>
          </ImageBackground>
        </View>

        <View style={styles.header}>
          <Text style={styles.greeting}>HOLA,</Text>
          <Text style={styles.name}>{user?.full_name?.toUpperCase() || user?.username?.toUpperCase()}</Text>
          <Text style={styles.tagline}>LISTO PARA ENTRENAR?</Text>
          {user?.membership_expiration_date ? (
            <View style={styles.membershipChip} testID="home-membership-date">
              <Ionicons name="shield-checkmark" size={14} color={colors.green} />
              <Text style={styles.membershipLabel}>MEMBRESÍA VENCE</Text>
              <Text style={styles.membershipDate}>
                {new Date(user.membership_expiration_date).toLocaleDateString("es-ES", { year: "numeric", month: "short", day: "2-digit" })}
              </Text>
            </View>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {LEVELS.map(l => (
            <TouchableOpacity key={l} onPress={() => setLevel(l)} style={[styles.chip, level === l && styles.chipActive]} testID={`level-filter-${l}`}>
              <Text style={[styles.chipText, level === l && styles.chipTextActive]}>{l.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={colors.red} style={{ marginTop: 60 }} />
        ) : (
          Object.keys(grouped).map(split => (
            <View key={split} style={{ marginBottom: spacing.lg }}>
              <Text style={styles.splitTitle}>{split.toUpperCase()}</Text>
              {grouped[split].map(r => (
                <TouchableOpacity
                  key={r.id}
                  testID={`routine-card-${r.id}`}
                  style={styles.cardWrap}
                  activeOpacity={0.85}
                  onPress={() => router.push(`/routine/${r.id}`)}
                >
                  <ImageBackground
                    source={{ uri: r.image_url || "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800" }}
                    style={styles.card}
                    imageStyle={{ borderRadius: radius.lg, opacity: 0.55 }}
                  >
                    <View style={styles.cardOverlay} />
                    <View style={styles.cardInner}>
                      <View style={styles.levelTag}>
                        <Text style={styles.levelTagText}>{r.level.toUpperCase()}</Text>
                      </View>
                      <View>
                        <Text style={styles.cardTitle}>{r.name}</Text>
                        <View style={styles.cardMetaRow}>
                          <Ionicons name="barbell" size={13} color={colors.textSecondary} />
                          <Text style={styles.cardMeta}>{r.exercises?.length || 0} ejercicios</Text>
                          <Ionicons name="play-circle" size={13} color={colors.red} style={{ marginLeft: 12 }} />
                          <Text style={[styles.cardMeta, { color: colors.red }]}>INICIAR</Text>
                        </View>
                      </View>
                    </View>
                  </ImageBackground>
                </TouchableOpacity>
              ))}
            </View>
          ))
        )}
        {!loading && filtered.length === 0 && (
          <Text style={styles.empty}>No hay rutinas para este nivel.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  heroBanner: { marginHorizontal: spacing.md, marginTop: spacing.md, marginBottom: spacing.md },
  heroImg: { height: 200, borderRadius: radius.lg, overflow: "hidden", justifyContent: "flex-end" },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,10,10,0.55)", borderRadius: radius.lg },
  heroContent: { padding: spacing.lg },
  heroEyebrow: { color: colors.red, fontSize: 11, letterSpacing: 2.5, fontWeight: "900", marginBottom: 6 },
  heroBigTitle: { color: colors.textPrimary, fontSize: 26, fontWeight: "900", letterSpacing: -0.5, lineHeight: 30 },
  heroDivider: { width: 50, height: 3, backgroundColor: colors.red, marginTop: spacing.sm, borderRadius: 2 },
  header: { padding: spacing.lg, paddingBottom: spacing.md },
  greeting: { color: colors.textSecondary, fontSize: 12, letterSpacing: 2, fontWeight: "700" },
  name: { color: colors.textPrimary, fontSize: 28, fontWeight: "900", letterSpacing: -0.5, marginTop: 2 },
  tagline: { color: colors.red, fontSize: 13, letterSpacing: 1.5, fontWeight: "800", marginTop: 4 },
  membershipChip: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    backgroundColor: "rgba(52,199,89,0.1)", paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radius.pill, borderWidth: 1, borderColor: "rgba(52,199,89,0.3)", marginTop: spacing.md,
  },
  membershipLabel: { color: colors.green, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  membershipDate: { color: colors.textPrimary, fontSize: 11, fontWeight: "800", marginLeft: 2 },
  chipsRow: { paddingHorizontal: spacing.md, gap: 8, marginBottom: spacing.md },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSubtle, marginRight: 6 },
  chipActive: { backgroundColor: colors.red, borderColor: colors.red },
  chipText: { color: colors.textSecondary, fontWeight: "700", fontSize: 11, letterSpacing: 1 },
  chipTextActive: { color: "#fff" },
  splitTitle: { color: colors.textSecondary, fontSize: 11, letterSpacing: 2, fontWeight: "900", marginHorizontal: spacing.md, marginBottom: spacing.sm },
  cardWrap: { marginHorizontal: spacing.md, marginBottom: spacing.md },
  card: { height: 170, borderRadius: radius.lg, overflow: "hidden", justifyContent: "space-between" },
  cardOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)", borderRadius: radius.lg },
  cardInner: { flex: 1, padding: spacing.md, justifyContent: "space-between" },
  levelTag: { alignSelf: "flex-start", backgroundColor: colors.red, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  levelTagText: { color: "#fff", fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  cardTitle: { color: colors.textPrimary, fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  cardMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  cardMeta: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  empty: { color: colors.textTertiary, textAlign: "center", marginTop: 60 },
});
