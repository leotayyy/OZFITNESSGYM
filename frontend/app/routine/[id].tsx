import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors, spacing, radius } from "../../src/theme";

type Exercise = { id: string; name: string; sets: number; reps: string; rest_seconds: number; video_url?: string; notes?: string };
type Routine = { id: string; name: string; description?: string; level: string; split: string; image_url?: string; exercises: Exercise[] };

function formatRest(s: number) {
  if (s >= 60) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return `${s}s`;
}

const ExerciseCard = ({ e, idx }: { e: Exercise; idx: number }) => (
  <View style={styles.exCard} testID={`exercise-card-${idx}`}>
    <View style={{ flexDirection: "row", gap: spacing.md }}>
      <View style={styles.videoBox}>
        {e.video_url ? (
          <Image source={{ uri: e.video_url }} style={styles.video} resizeMode="cover" />
        ) : (
          <View style={[styles.video, { alignItems: "center", justifyContent: "center" }]}>
            <Ionicons name="barbell" size={28} color={colors.textTertiary} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, justifyContent: "space-between" }}>
        <View>
          <Text style={styles.exNum}>EJERCICIO {String(idx + 1).padStart(2, "0")}</Text>
          <Text style={styles.exName} numberOfLines={2}>{e.name}</Text>
        </View>
        <View style={styles.metricsRow}>
          <View style={styles.metric}>
            <Text style={styles.metricVal}>{e.sets}</Text>
            <Text style={styles.metricLabel}>SETS</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricVal}>{e.reps}</Text>
            <Text style={styles.metricLabel}>REPS</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricVal}>{formatRest(e.rest_seconds)}</Text>
            <Text style={styles.metricLabel}>REST</Text>
          </View>
        </View>
      </View>
    </View>
    {e.notes ? (
      <View style={styles.notes}>
        <Ionicons name="information-circle" size={14} color={colors.amber} />
        <Text style={styles.notesText}>{e.notes}</Text>
      </View>
    ) : null}
  </View>
);

export default function RoutineDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/routines/${id}`);
        setRoutine(data);
      } catch {}
      setLoading(false);
    })();
  }, [id]);

  if (loading) {
    return (
      <View style={styles.center}><ActivityIndicator color={colors.red} size="large" /></View>
    );
  }
  if (!routine) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ color: colors.textPrimary, textAlign: "center", marginTop: 60 }}>Rutina no encontrada</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={styles.heroWrap}>
          <Image
            source={{ uri: routine.image_url || "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=1000" }}
            style={styles.heroImg}
          />
          <View style={styles.heroOverlay} />
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} testID="back-button">
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.heroInfo}>
            <View style={styles.tagsRow}>
              <View style={styles.tag}><Text style={styles.tagText}>{routine.level.toUpperCase()}</Text></View>
              <View style={[styles.tag, { backgroundColor: colors.surfaceElevated, borderColor: colors.borderMedium, borderWidth: 1 }]}>
                <Text style={[styles.tagText, { color: colors.textPrimary }]}>{routine.split.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{routine.name}</Text>
            {routine.description ? <Text style={styles.heroDesc}>{routine.description}</Text> : null}
          </View>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Ionicons name="barbell" size={18} color={colors.red} />
            <Text style={styles.summaryVal}>{routine.exercises.length}</Text>
            <Text style={styles.summaryLabel}>EJERCICIOS</Text>
          </View>
          <View style={styles.summaryItem}>
            <Ionicons name="repeat" size={18} color={colors.red} />
            <Text style={styles.summaryVal}>{routine.exercises.reduce((a, e) => a + e.sets, 0)}</Text>
            <Text style={styles.summaryLabel}>TOTAL SETS</Text>
          </View>
          <View style={styles.summaryItem}>
            <Ionicons name="time" size={18} color={colors.red} />
            <Text style={styles.summaryVal}>~{Math.round(routine.exercises.reduce((a, e) => a + e.sets * (e.rest_seconds + 45), 0) / 60)}m</Text>
            <Text style={styles.summaryLabel}>DURACIÓN</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>EJERCICIOS</Text>
        {routine.exercises.map((e, i) => <ExerciseCard key={e.id || i} e={e} idx={i} />)}
      </ScrollView>

      <View style={styles.startBar}>
        <TouchableOpacity
          testID="start-workout-button"
          style={[styles.startBtn, started && { backgroundColor: colors.green }]}
          onPress={() => setStarted(s => !s)}
        >
          <Ionicons name={started ? "checkmark" : "play"} size={22} color="#fff" />
          <Text style={styles.startBtnText}>{started ? "ENTRENANDO" : "INICIAR ENTRENAMIENTO"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  heroWrap: { height: 280, position: "relative" },
  heroImg: { ...StyleSheet.absoluteFillObject, width: "100%" },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,10,10,0.55)" },
  backBtn: { position: "absolute", top: 16, left: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  heroInfo: { position: "absolute", bottom: 0, left: 0, right: 0, padding: spacing.lg },
  tagsRow: { flexDirection: "row", gap: 8, marginBottom: spacing.sm },
  tag: { backgroundColor: colors.red, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  tagText: { color: "#fff", fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  heroTitle: { color: colors.textPrimary, fontSize: 32, fontWeight: "900", letterSpacing: -1 },
  heroDesc: { color: colors.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  summaryRow: { flexDirection: "row", gap: spacing.sm, padding: spacing.md },
  summaryItem: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, alignItems: "center", gap: 4, borderWidth: 1, borderColor: colors.borderSubtle },
  summaryVal: { color: colors.textPrimary, fontSize: 20, fontWeight: "900" },
  summaryLabel: { color: colors.textSecondary, fontSize: 9, letterSpacing: 1, fontWeight: "700" },
  sectionTitle: { color: colors.textSecondary, fontSize: 11, letterSpacing: 2, fontWeight: "900", marginHorizontal: spacing.md, marginTop: spacing.sm, marginBottom: spacing.md },
  exCard: { backgroundColor: colors.surface, marginHorizontal: spacing.md, marginBottom: spacing.md, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.borderSubtle },
  videoBox: { width: 100, height: 100, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.surfaceElevated },
  video: { width: "100%", height: "100%" },
  exNum: { color: colors.red, fontSize: 10, letterSpacing: 1.5, fontWeight: "900" },
  exName: { color: colors.textPrimary, fontSize: 17, fontWeight: "900", marginTop: 4 },
  metricsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  metric: { flex: 1, backgroundColor: colors.surfaceElevated, borderRadius: radius.sm, padding: 8, alignItems: "center" },
  metricVal: { color: colors.textPrimary, fontSize: 16, fontWeight: "900" },
  metricLabel: { color: colors.textSecondary, fontSize: 9, letterSpacing: 1, fontWeight: "700" },
  notes: { flexDirection: "row", gap: 6, marginTop: spacing.md, padding: 10, backgroundColor: "rgba(255,159,10,0.1)", borderRadius: radius.sm, borderLeftWidth: 2, borderLeftColor: colors.amber },
  notesText: { color: colors.textSecondary, fontSize: 12, flex: 1, lineHeight: 17 },
  startBar: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.bg, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  startBtn: { backgroundColor: colors.red, borderRadius: radius.md, padding: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  startBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1.5, fontSize: 14 },
});
