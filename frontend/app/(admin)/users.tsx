import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, Modal,
  KeyboardAvoidingView, Platform, Alert, ScrollView, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors, spacing, radius } from "../../src/theme";

type User = {
  id: string; username: string; full_name: string;
  membership_type?: string; membership_expiration_date?: string;
  membership_status: string; is_active: boolean;
};

const MEMBERSHIPS = ["weekly", "monthly", "yearly"] as const;

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-ES", { year: "numeric", month: "short", day: "2-digit" });
}
function isoToDMY(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function parseDMY(value: string): Date | null {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const dd = parseInt(m[1]), mm = parseInt(m[2]) - 1, yyyy = parseInt(m[3]);
  const d = new Date(yyyy, mm, dd, 23, 59, 59);
  if (d.getFullYear() !== yyyy || d.getMonth() !== mm || d.getDate() !== dd) return null;
  return d;
}
function autoFormatDMY(raw: string, prev: string): string {
  // Strip non-digits then re-insert slashes; allow user deletion
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  let out = digits;
  if (digits.length >= 5) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  else if (digits.length >= 3) out = `${digits.slice(0, 2)}/${digits.slice(2)}`;
  // When deleting, don't auto-add trailing slash
  if (raw.length < prev.length && (out.endsWith("/"))) out = out.slice(0, -1);
  return out;
}

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; user?: User }>({ open: false });

  // form
  const [fUsername, setFUsername] = useState("");
  const [fName, setFName] = useState("");
  const [fPassword, setFPassword] = useState("");
  const [fRole, setFRole] = useState<"client" | "admin">("client");
  const [fType, setFType] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [fActive, setFActive] = useState(true);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [customDays, setCustomDays] = useState<string>("");
  const [exactDate, setExactDate] = useState<string>(""); // DD/MM/YYYY
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const { data } = await api.get("/users", { params: q ? { search: q } : {} });
      setUsers(data);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  const openCreate = () => {
    setModal({ open: true });
    setFUsername(""); setFName(""); setFPassword("1234"); setFType("monthly"); setFActive(true);
    setExtendDays(30); setCustomDays(""); setExactDate(""); setFRole("client");
  };
  const openEdit = (u: User) => {
    setModal({ open: true, user: u });
    setFUsername(u.username); setFName(u.full_name); setFPassword("");
    setFType((u.membership_type as any) || "monthly");
    setFActive(u.is_active);
    setExtendDays(0);
    setCustomDays("");
    setExactDate(isoToDMY(u.membership_expiration_date)); // pre-fill current expiration
  };

  const save = async () => {
    if (!fUsername.trim() || !fName.trim()) { Alert.alert("Falta info", "Usuario y nombre son obligatorios"); return; }
    setSaving(true);
    // Resolve expiration date — priority: exactDate > customDays > extendDays
    let resolvedExpiration: string | null = null;
    const parsedExact = parseDMY(exactDate);
    const originalDMY = modal.user ? isoToDMY(modal.user.membership_expiration_date) : "";
    if (parsedExact && exactDate !== originalDMY) {
      resolvedExpiration = parsedExact.toISOString();
    } else {
      const parsedCustom = parseInt(customDays);
      const finalDays = customDays && !isNaN(parsedCustom) && parsedCustom > 0 ? parsedCustom : extendDays;
      if (finalDays > 0) resolvedExpiration = addDays(finalDays);
    }
    // Validate exactDate format if user typed something invalid
    if (exactDate && !parsedExact) {
      Alert.alert("Fecha inválida", "Usa formato DD/MM/AAAA (ej. 31/12/2026)");
      setSaving(false);
      return;
    }
    try {
      if (modal.user) {
        const body: any = { full_name: fName, is_active: fActive };
        if (modal.user.role === "client") {
          body.membership_type = fType;
          if (resolvedExpiration) body.membership_expiration_date = resolvedExpiration;
        }
        if (fUsername.trim().toLowerCase() !== modal.user.username) {
          body.username = fUsername.trim().toLowerCase();
        }
        if (fPassword) body.password = fPassword;
        await api.put(`/users/${modal.user.id}`, body);
      } else {
        if (!fPassword) { Alert.alert("Falta info", "La contraseña es obligatoria"); setSaving(false); return; }
        const body: any = { username: fUsername, password: fPassword, full_name: fName, membership_type: fType };
        if (resolvedExpiration) body.membership_expiration_date = resolvedExpiration;
        await api.post("/users", body);
      }
      setModal({ open: false });
      load(search);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || "No se pudo guardar");
    }
    setSaving(false);
  };

  const [confirmDelete, setConfirmDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const askRemove = (u: User) => setConfirmDelete(u);
  const doRemove = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/users/${confirmDelete.id}`);
      setConfirmDelete(null);
      setModal({ open: false });
      load(search);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || "No se pudo eliminar");
    }
    setDeleting(false);
  };

  const renderItem = ({ item }: { item: User }) => (
    <View style={styles.userRow} testID={`user-row-${item.username}`}>
      <TouchableOpacity style={styles.userMain} onPress={() => openEdit(item)}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.full_name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.userName}>{item.full_name}</Text>
          <Text style={styles.userMeta}>@{item.username} · {item.membership_type?.toUpperCase()}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <View style={[styles.statusPill, { backgroundColor: item.membership_status === "active" ? "rgba(52,199,89,0.15)" : "rgba(255,59,48,0.15)" }]}>
            <Text style={[styles.statusText, { color: item.membership_status === "active" ? colors.green : colors.red }]}>
              {item.membership_status === "active" ? "ACTIVO" : "VENCIDO"}
            </Text>
          </View>
          <Text style={styles.expDate}>{formatDate(item.membership_expiration_date)}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.deleteIcon}
        onPress={() => askRemove(item)}
        testID={`delete-user-${item.username}`}
      >
        <Ionicons name="trash-outline" size={18} color={colors.red} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>USUARIOS</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate} testID="add-user-button">
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>NUEVO</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textTertiary} />
        <TextInput
          testID="search-users-input"
          style={styles.searchInput}
          placeholder="Buscar por nombre o usuario..."
          placeholderTextColor={colors.textTertiary}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.red} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={<Text style={styles.empty}>Sin usuarios. Toca NUEVO para crear uno.</Text>}
        />
      )}

      <Modal visible={modal.open} transparent animationType="slide" onRequestClose={() => setModal({ open: false })}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBg}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{modal.user ? "EDITAR USUARIO" : "NUEVO USUARIO"}</Text>

            <Text style={styles.label}>USUARIO</Text>
            <TextInput
              testID="form-username"
              style={styles.input}
              autoCapitalize="none"
              value={fUsername}
              onChangeText={setFUsername}
              placeholder="ej. carlos"
              placeholderTextColor={colors.textTertiary}
            />

            <Text style={styles.label}>NOMBRE COMPLETO</Text>
            <TextInput testID="form-fullname" style={styles.input} value={fName} onChangeText={setFName} placeholder="Carlos Mendez" placeholderTextColor={colors.textTertiary} />

            <Text style={styles.label}>{modal.user ? "NUEVA CONTRASEÑA (opcional)" : "CONTRASEÑA"}</Text>
            <TextInput testID="form-password" style={styles.input} value={fPassword} onChangeText={setFPassword} secureTextEntry placeholder="••••" placeholderTextColor={colors.textTertiary} />

            {!modal.user && (
              <>
                <Text style={styles.label}>ROL</Text>
                <View style={styles.pillRow}>
                  <TouchableOpacity onPress={() => setFRole("client")} style={[styles.pill, fRole === "client" && styles.pillActive]} testID="role-client">
                    <Text style={[styles.pillText, fRole === "client" && styles.pillTextActive]}>CLIENTE</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFRole("admin")} style={[styles.pill, fRole === "admin" && styles.pillActive]} testID="role-admin">
                    <Text style={[styles.pillText, fRole === "admin" && styles.pillTextActive]}>ADMIN</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {(modal.user || fRole === "client") && (<>
            <Text style={styles.label}>TIPO DE MEMBRESÍA</Text>
            <View style={styles.pillRow}>
              {MEMBERSHIPS.map((m) => (
                <TouchableOpacity key={m} testID={`type-${m}`} onPress={() => setFType(m)} style={[styles.pill, fType === m && styles.pillActive]}>
                  <Text style={[styles.pillText, fType === m && styles.pillTextActive]}>{m.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>VISITA / DURACIÓN RÁPIDA</Text>
            <View style={styles.pillRow}>
              {[1, 7, 30, 365].map((d) => (
                <TouchableOpacity
                  key={d}
                  testID={`visit-${d}`}
                  onPress={() => { setExtendDays(d); setCustomDays(""); }}
                  style={[styles.pill, extendDays === d && !customDays && styles.pillActive]}
                >
                  <Text style={[styles.pillText, extendDays === d && !customDays && styles.pillTextActive]}>+{d}d</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>DÍAS PERSONALIZADOS</Text>
            <View style={styles.customRow}>
              <TextInput
                testID="custom-days-input"
                style={[styles.input, { flex: 1 }]}
                placeholder="Ej. 60 = 2 meses"
                placeholderTextColor={colors.textTertiary}
                keyboardType="numeric"
                value={customDays}
                onChangeText={(v) => { setCustomDays(v); if (v) setExactDate(""); }}
              />
              <View style={styles.suffix}>
                <Text style={styles.suffixText}>DÍAS</Text>
              </View>
            </View>
            {customDays && !isNaN(parseInt(customDays)) && parseInt(customDays) > 0 ? (
              <Text style={styles.previewText} testID="custom-days-preview">
                Vencerá en {parseInt(customDays)} días → {new Date(Date.now() + parseInt(customDays) * 86400000).toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "2-digit" })}
              </Text>
            ) : null}

            <Text style={styles.label}>FECHA EXACTA DE VENCIMIENTO</Text>
            <View style={styles.customRow}>
              <TextInput
                testID="exact-date-input"
                style={[styles.input, { flex: 1 }]}
                placeholder="DD/MM/AAAA"
                placeholderTextColor={colors.textTertiary}
                keyboardType="numeric"
                value={exactDate}
                onChangeText={(v) => { setExactDate(autoFormatDMY(v, exactDate)); if (v) setCustomDays(""); }}
                maxLength={10}
              />
              {exactDate ? (
                <TouchableOpacity style={styles.clearBtn} onPress={() => setExactDate("")} testID="clear-exact-date">
                  <Ionicons name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
            {exactDate ? (
              parseDMY(exactDate) ? (
                <Text style={styles.previewText} testID="exact-date-preview">
                  Vencerá el {parseDMY(exactDate)!.toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "2-digit" })}
                </Text>
              ) : (
                <Text style={styles.errorPreview}>Formato inválido. Usa DD/MM/AAAA</Text>
              )
            ) : null}
            </>)}

            {modal.user && (
              <TouchableOpacity onPress={() => setFActive(!fActive)} style={styles.toggle}>
                <Ionicons name={fActive ? "checkmark-circle" : "close-circle"} size={22} color={fActive ? colors.green : colors.red} />
                <Text style={styles.toggleText}>{fActive ? "Cuenta activa" : "Cuenta desactivada"}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity testID="save-user-button" style={[styles.primaryBtn, saving && { opacity: 0.6 }]} disabled={saving} onPress={save}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{modal.user ? "GUARDAR CAMBIOS" : "CREAR USUARIO"}</Text>}
            </TouchableOpacity>

            {modal.user && (
              <TouchableOpacity onPress={() => { askRemove(modal.user!); }} style={styles.deleteBtn} testID="delete-from-modal">
                <Ionicons name="trash" size={16} color={colors.red} />
                <Text style={styles.deleteText}>ELIMINAR USUARIO</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={() => setModal({ open: false })} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>CANCELAR</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Confirm delete modal (works on web + native) */}
      <Modal visible={!!confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.confirmBg}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="warning" size={32} color={colors.red} />
            </View>
            <Text style={styles.confirmTitle}>ELIMINAR USUARIO</Text>
            <Text style={styles.confirmBody}>
              ¿Estás seguro de eliminar a{" "}
              <Text style={{ color: colors.textPrimary, fontWeight: "900" }}>{confirmDelete?.full_name}</Text>?{"\n"}
              Esta acción no se puede deshacer.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={[styles.confirmBtn, styles.confirmCancel]} onPress={() => setConfirmDelete(null)} testID="cancel-delete-button">
                <Text style={styles.confirmCancelText}>CANCELAR</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmDelete, deleting && { opacity: 0.6 }]}
                onPress={doRemove}
                disabled={deleting}
                testID="confirm-delete-button"
              >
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
  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.surface,
    margin: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  searchInput: { flex: 1, color: colors.textPrimary, paddingVertical: 12 },
  userRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, overflow: "hidden",
  },
  userMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  deleteIcon: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.md, alignSelf: "stretch",
    alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderLeftColor: colors.borderSubtle,
    backgroundColor: "rgba(255,59,48,0.05)",
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.redGlow, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.red },
  avatarText: { color: colors.red, fontWeight: "900", fontSize: 18 },
  userName: { color: colors.textPrimary, fontWeight: "700", fontSize: 15 },
  userMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  statusText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  expDate: { color: colors.textTertiary, fontSize: 11, marginTop: 4 },
  empty: { color: colors.textTertiary, textAlign: "center", marginTop: 60 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: colors.surface, padding: spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 40 },
  modalHandle: { width: 50, height: 4, backgroundColor: colors.borderMedium, alignSelf: "center", borderRadius: 2, marginBottom: spacing.lg },
  modalTitle: { color: colors.textPrimary, fontSize: 22, fontWeight: "900", letterSpacing: -0.5, marginBottom: spacing.lg },
  label: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.2, fontWeight: "700", marginBottom: 6, marginTop: spacing.md },
  input: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: spacing.md, color: colors.textPrimary, borderWidth: 1, borderColor: colors.borderSubtle },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle },
  pillActive: { backgroundColor: colors.red, borderColor: colors.red },
  pillText: { color: colors.textSecondary, fontWeight: "700", fontSize: 12, letterSpacing: 0.5 },
  pillTextActive: { color: "#fff" },
  customRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  suffix: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 16, borderWidth: 1, borderColor: colors.borderSubtle },
  suffixText: { color: colors.textSecondary, fontWeight: "900", letterSpacing: 1.2, fontSize: 12 },
  previewText: { color: colors.green, fontSize: 12, fontWeight: "700", marginTop: 8, letterSpacing: 0.3 },
  toggle: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.md },
  toggleText: { color: colors.textPrimary, fontWeight: "600" },
  primaryBtn: { backgroundColor: colors.red, borderRadius: radius.md, padding: spacing.md, alignItems: "center", marginTop: spacing.lg },
  primaryBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1.2 },
  deleteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: spacing.md, marginTop: spacing.sm },
  deleteText: { color: colors.red, fontWeight: "800", letterSpacing: 1.2, fontSize: 12 },
  cancelBtn: { padding: spacing.md, alignItems: "center" },
  cancelText: { color: colors.textTertiary, fontWeight: "700" },
  confirmBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", alignItems: "center", justifyContent: "center", padding: spacing.lg },
  confirmCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, width: "100%", maxWidth: 360,
    borderWidth: 1, borderColor: colors.red, alignItems: "center",
  },
  confirmIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.redGlow,
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.red, marginBottom: spacing.md,
  },
  confirmTitle: { color: colors.red, fontSize: 16, fontWeight: "900", letterSpacing: 1.5 },
  confirmBody: { color: colors.textSecondary, fontSize: 14, textAlign: "center", marginTop: spacing.sm, lineHeight: 20 },
  confirmActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg, alignSelf: "stretch" },
  confirmBtn: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.md, alignItems: "center" },
  confirmCancel: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle },
  confirmCancelText: { color: colors.textPrimary, fontWeight: "800", letterSpacing: 1 },
  confirmDelete: { backgroundColor: colors.red },
  confirmDeleteText: { color: "#fff", fontWeight: "900", letterSpacing: 1.2 },
});
