import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Modal,
  TextInput, ScrollView, KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors, spacing, radius } from "../../src/theme";

const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
const SPLITS = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Piernas", "Abdomen", "Full Body"] as const;

type Exercise = { id?: string; name: string; sets: number; reps: string; rest_seconds: number; video_url?: string; notes?: string };
type Routine = {
  id: string; name: string; description?: string;
  level: string; split: string; image_url?: string; exercises: Exercise[];
};

export default function Routines() {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [filterSplit, setFilterSplit] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; routine?: Routine }>({ open: false });

  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [level, setLevel] = useState<typeof LEVELS[number]>("Intermediate");
  const [split, setSplit] = useState<typeof SPLITS[number]>("Pecho");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/routines");
      setRoutines(data);
    } catch {}
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = filterSplit ? routines.filter(r => r.split === filterSplit) : routines;

  const openCreate = () => {
    setModal({ open: true });
    setName(""); setDesc(""); setLevel("Intermediate"); setSplit("Push");
    setExercises([{ name: "", sets: 3, reps: "10", rest_seconds: 60 }]);
  };
  const openEdit = (r: Routine) => {
    setModal({ open: true, routine: r });
    setName(r.name); setDesc(r.description || ""); setLevel(r.level as any); setSplit(r.split as any);
    setExercises(r.exercises.length ? r.exercises : [{ name: "", sets: 3, reps: "10", rest_seconds: 60 }]);
  };

  const save = async () => {
    if (!name.trim()) { Alert.alert("Falta info", "Nombre obligatorio"); return; }
    setSaving(true);
    try {
      const body = { name, description: desc, level, split, exercises: exercises.filter(e => e.name.trim()) };
      if (modal.routine) await api.put(`/routines/${modal.routine.id}`, body);
      else await api.post("/routines", body);
      setModal({ open: false });
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || "No se pudo guardar");
    }
    setSaving(false);
  };

  const [confirmDelete, setConfirmDelete] = useState<Routine | null>(null);
  const [deleting, setDeleting] = useState(false);

  const askRemove = (r: Routine) => setConfirmDelete(r);
  const doRemove = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/routines/${confirmDelete.id}`);
      setConfirmDelete(null);
      setModal({ open: false });
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || "No se pudo eliminar");
    }
    setDeleting(false);
  };

  const updateEx = (i: number, key: keyof Exercise, val: any) => {
    setExercises(prev => prev.map((e, idx) => idx === i ? { ...e, [key]: val } : e));
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>RUTINAS</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate} testID="add-routine-button">
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>NUEVA</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        <TouchableOpacity onPress={() => setFilterSplit(null)} style={[styles.chip, !filterSplit && styles.chipActive]}>
          <Text style={[styles.chipText, !filterSplit && styles.chipTextActive]}>TODAS</Text>
        </TouchableOpacity>
        {SPLITS.map((s) => (
          <TouchableOpacity key={s} onPress={() => setFilterSplit(s)} style={[styles.chip, filterSplit === s && styles.chipActive]}>
            <Text style={[styles.chipText, filterSplit === s && styles.chipTextActive]}>{s.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.red} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => (
            <View style={styles.routineRow} testID={`routine-${item.id}`}>
              <TouchableOpacity style={styles.routineMain} onPress={() => openEdit(item)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.routineName}>{item.name}</Text>
                  <Text style={styles.routineMeta}>{item.level} · {item.split} · {item.exercises?.length || 0} ejercicios</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteIcon} onPress={() => askRemove(item)} testID={`delete-routine-${item.id}`}>
                <Ionicons name="trash-outline" size={18} color={colors.red} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>Sin rutinas. Toca NUEVA.</Text>}
        />
      )}

      <Modal visible={modal.open} transparent animationType="slide" onRequestClose={() => setModal({ open: false })}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>{modal.routine ? "EDITAR RUTINA" : "NUEVA RUTINA"}</Text>

              <Text style={styles.label}>NOMBRE</Text>
              <TextInput testID="routine-name" style={styles.input} value={name} onChangeText={setName} placeholder="ej. Push Power" placeholderTextColor={colors.textTertiary} />

              <Text style={styles.label}>DESCRIPCIÓN</Text>
              <TextInput style={[styles.input, { minHeight: 60 }]} value={desc} onChangeText={setDesc} placeholder="Descripción breve" placeholderTextColor={colors.textTertiary} multiline />

              <Text style={styles.label}>NIVEL</Text>
              <View style={styles.pillRow}>
                {LEVELS.map(l => (
                  <TouchableOpacity key={l} onPress={() => setLevel(l)} style={[styles.pill, level === l && styles.pillActive]}>
                    <Text style={[styles.pillText, level === l && styles.pillTextActive]}>{l.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>SPLIT</Text>
              <View style={styles.pillRow}>
                {SPLITS.map(s => (
                  <TouchableOpacity key={s} onPress={() => setSplit(s)} style={[styles.pill, split === s && styles.pillActive]}>
                    <Text style={[styles.pillText, split === s && styles.pillTextActive]}>{s.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { marginTop: spacing.lg }]}>EJERCICIOS</Text>
              {exercises.map((e, i) => (
                <View key={i} style={styles.exCard}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={styles.exNum}>#{i + 1}</Text>
                    <TouchableOpacity onPress={() => setExercises(exercises.filter((_, idx) => idx !== i))}>
                      <Ionicons name="trash-outline" size={18} color={colors.red} />
                    </TouchableOpacity>
                  </View>
                  <TextInput style={styles.input} placeholder="Nombre ejercicio" placeholderTextColor={colors.textTertiary} value={e.name} onChangeText={v => updateEx(i, "name", v)} />
                  <View style={styles.metricLabelsRow}>
                    <Text style={styles.metricLabel}>SERIES</Text>
                    <Text style={styles.metricLabel}>REPETICIONES</Text>
                    <Text style={styles.metricLabel}>DESCANSO (s)</Text>
                  </View>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                    <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" placeholder="3" placeholderTextColor={colors.textTertiary} value={String(e.sets)} onChangeText={v => updateEx(i, "sets", parseInt(v) || 0)} />
                    <TextInput style={[styles.input, { flex: 1 }]} placeholder="10-12" placeholderTextColor={colors.textTertiary} value={e.reps} onChangeText={v => updateEx(i, "reps", v)} />
                    <TextInput style={[styles.input, { flex: 1 }]} keyboardType="numeric" placeholder="60" placeholderTextColor={colors.textTertiary} value={String(e.rest_seconds)} onChangeText={v => updateEx(i, "rest_seconds", parseInt(v) || 0)} />
                  </View>
                  <TextInput style={[styles.input, { marginTop: 8 }]} placeholder="URL video/GIF (opcional)" placeholderTextColor={colors.textTertiary} value={e.video_url || ""} onChangeText={v => updateEx(i, "video_url", v)} />
                  <TextInput style={[styles.input, { marginTop: 8 }]} placeholder="Notas (opcional)" placeholderTextColor={colors.textTertiary} value={e.notes || ""} onChangeText={v => updateEx(i, "notes", v)} />
                </View>
              ))}
              <TouchableOpacity style={styles.addExBtn} onPress={() => setExercises([...exercises, { name: "", sets: 3, reps: "10", rest_seconds: 60 }])}>
                <Ionicons name="add" size={18} color={colors.red} />
                <Text style={styles.addExText}>AGREGAR EJERCICIO</Text>
              </TouchableOpacity>

              <TouchableOpacity testID="save-routine-button" style={[styles.primaryBtn, saving && { opacity: 0.6 }]} disabled={saving} onPress={save}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{modal.routine ? "GUARDAR" : "CREAR RUTINA"}</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setModal({ open: false })} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>CANCELAR</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.confirmBg}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="warning" size={32} color={colors.red} />
            </View>
            <Text style={styles.confirmTitle}>ELIMINAR RUTINA</Text>
            <Text style={styles.confirmBody}>
              ¿Estás seguro de eliminar "<Text style={{ color: colors.textPrimary, fontWeight: "900" }}>{confirmDelete?.name}</Text>"?{"\n"}Esta acción no se puede deshacer.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={[styles.confirmBtn, styles.confirmCancel]} onPress={() => setConfirmDelete(null)}>
                <Text style={styles.confirmCancelText}>CANCELAR</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.confirmBtn, styles.confirmDelete, deleting && { opacity: 0.6 }]} onPress={doRemove} disabled={deleting} testID="confirm-delete-routine-button">
                {deleting ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmDeleteText}>ELIMINAR</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: "900", letterSpacing: -0.5 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.red, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  addBtnText: { color: "#fff", fontWeight: "900", fontSize: 12, letterSpacing: 1.2 },
  chipsRow: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSubtle, marginRight: 6 },
  chipActive: { backgroundColor: colors.red, borderColor: colors.red },
  chipText: { color: colors.textSecondary, fontWeight: "700", fontSize: 11, letterSpacing: 1 },
  chipTextActive: { color: "#fff" },
  routineRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, borderLeftWidth: 3, borderLeftColor: colors.red, overflow: "hidden" },
  routineMain: { flex: 1, flexDirection: "row", alignItems: "center", padding: spacing.md },
  deleteIcon: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, alignSelf: "stretch", alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderLeftColor: colors.borderSubtle, backgroundColor: "rgba(255,59,48,0.05)" },
  routineName: { color: colors.textPrimary, fontSize: 16, fontWeight: "800" },
  routineMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  empty: { color: colors.textTertiary, textAlign: "center", marginTop: 60 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: colors.surface, padding: spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "92%" },
  modalHandle: { width: 50, height: 4, backgroundColor: colors.borderMedium, alignSelf: "center", borderRadius: 2, marginBottom: spacing.md },
  modalTitle: { color: colors.textPrimary, fontSize: 22, fontWeight: "900", letterSpacing: -0.5, marginBottom: spacing.md },
  label: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.2, fontWeight: "700", marginBottom: 6, marginTop: spacing.md },
  input: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: spacing.md, color: colors.textPrimary, borderWidth: 1, borderColor: colors.borderSubtle },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle },
  pillActive: { backgroundColor: colors.red, borderColor: colors.red },
  pillText: { color: colors.textSecondary, fontWeight: "700", fontSize: 11 },
  pillTextActive: { color: "#fff" },
  exCard: { backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.borderSubtle },
  exNum: { color: colors.red, fontWeight: "900", letterSpacing: 1, marginBottom: 6 },
  addExBtn: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, padding: spacing.md, borderWidth: 1, borderStyle: "dashed", borderColor: colors.red, borderRadius: radius.md, marginTop: spacing.sm },
  addExText: { color: colors.red, fontWeight: "800", letterSpacing: 1 },
  primaryBtn: { backgroundColor: colors.red, borderRadius: radius.md, padding: spacing.md, alignItems: "center", marginTop: spacing.lg },
  primaryBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1.2 },
  cancelBtn: { padding: spacing.md, alignItems: "center" },
  cancelText: { color: colors.textTertiary, fontWeight: "700" },
  metricLabelsRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  metricLabel: { flex: 1, color: colors.textSecondary, fontSize: 10, letterSpacing: 1.2, fontWeight: "700" },
  confirmBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", alignItems: "center", justifyContent: "center", padding: spacing.lg },
  confirmCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, width: "100%", maxWidth: 360, borderWidth: 1, borderColor: colors.red, alignItems: "center" },
  confirmIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.redGlow, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.red, marginBottom: spacing.md },
  confirmTitle: { color: colors.red, fontSize: 16, fontWeight: "900", letterSpacing: 1.5 },
  confirmBody: { color: colors.textSecondary, fontSize: 14, textAlign: "center", marginTop: spacing.sm, lineHeight: 20 },
  confirmActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg, alignSelf: "stretch" },
  confirmBtn: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.md, alignItems: "center" },
  confirmCancel: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle },
  confirmCancelText: { color: colors.textPrimary, fontWeight: "800", letterSpacing: 1 },
  confirmDelete: { backgroundColor: colors.red },
  confirmDeleteText: { color: "#fff", fontWeight: "900", letterSpacing: 1.2 },
});
