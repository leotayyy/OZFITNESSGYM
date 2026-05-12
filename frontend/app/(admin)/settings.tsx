import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/AuthContext";
import { api, saveToken } from "../../src/api";
import { colors, spacing, radius } from "../../src/theme";

export default function Settings() {
  const { user, signOut, refresh } = useAuth();
  const router = useRouter();
  const [credOpen, setCredOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  const openCred = () => {
    setCredOpen(true);
    setCurrentPw(""); setNewUsername(user?.username || ""); setNewPw(""); setConfirmPw(""); setError("");
  };

  const saveCredentials = async () => {
    setError("");
    if (!currentPw) { setError("Ingresa tu contraseña actual"); return; }
    if (newPw && newPw !== confirmPw) { setError("Las contraseñas nuevas no coinciden"); return; }
    const usernameChanged = !!newUsername.trim() && newUsername.trim().toLowerCase() !== user?.username;
    if (!usernameChanged && !newPw) { setError("Cambia el usuario o la contraseña"); return; }
    setSaving(true);
    try {
      const body: any = { current_password: currentPw };
      if (usernameChanged) body.new_username = newUsername.trim().toLowerCase();
      if (newPw) body.new_password = newPw;
      const { data } = await api.post("/auth/change-credentials", body);
      // store the new token so subsequent calls work
      if (data?.access_token) await saveToken(data.access_token);
      await refresh();
      setCredOpen(false);
      Alert.alert("Listo", "Credenciales actualizadas correctamente. Vuelve a iniciar sesión por seguridad.", [
        { text: "OK", onPress: async () => { await signOut(); router.replace("/login"); } },
      ]);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo actualizar");
    }
    setSaving(false);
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

        <TouchableOpacity style={styles.actionCard} onPress={openCred} testID="open-change-credentials">
          <Ionicons name="key" size={22} color={colors.red} />
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>CAMBIAR CREDENCIALES</Text>
            <Text style={styles.actionSubtitle}>Actualiza tu usuario o contraseña</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
        </TouchableOpacity>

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

      <Modal visible={credOpen} transparent animationType="slide" onRequestClose={() => setCredOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBg}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>CAMBIAR CREDENCIALES</Text>
            <Text style={styles.modalHint}>Verifica con tu contraseña actual antes de modificar.</Text>

            <Text style={styles.label}>CONTRASEÑA ACTUAL</Text>
            <TextInput
              testID="current-password-input"
              style={styles.input}
              secureTextEntry
              placeholder="••••"
              placeholderTextColor={colors.textTertiary}
              value={currentPw}
              onChangeText={setCurrentPw}
            />

            <Text style={[styles.label, { marginTop: spacing.lg }]}>NUEVO USUARIO</Text>
            <TextInput
              testID="new-username-input"
              style={styles.input}
              autoCapitalize="none"
              placeholder="admin"
              placeholderTextColor={colors.textTertiary}
              value={newUsername}
              onChangeText={setNewUsername}
            />

            <Text style={styles.label}>NUEVA CONTRASEÑA (opcional)</Text>
            <TextInput
              testID="new-password-input"
              style={styles.input}
              secureTextEntry
              placeholder="Dejar vacío para no cambiar"
              placeholderTextColor={colors.textTertiary}
              value={newPw}
              onChangeText={setNewPw}
            />

            <Text style={styles.label}>CONFIRMAR NUEVA CONTRASEÑA</Text>
            <TextInput
              testID="confirm-password-input"
              style={styles.input}
              secureTextEntry
              placeholder="Repite la nueva contraseña"
              placeholderTextColor={colors.textTertiary}
              value={confirmPw}
              onChangeText={setConfirmPw}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              testID="save-credentials-button"
              style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
              onPress={saveCredentials}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>GUARDAR CAMBIOS</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setCredOpen(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>CANCELAR</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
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
  actionCard: {
    flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surface,
    padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle,
    borderLeftWidth: 3, borderLeftColor: colors.red, marginBottom: spacing.md,
  },
  actionTitle: { color: colors.textPrimary, fontWeight: "900", letterSpacing: 1, fontSize: 13 },
  actionSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "rgba(255,59,48,0.1)", padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.red, marginTop: spacing.lg },
  logoutText: { color: colors.red, fontWeight: "900", letterSpacing: 1.2 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: colors.surface, padding: spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 40 },
  modalHandle: { width: 50, height: 4, backgroundColor: colors.borderMedium, alignSelf: "center", borderRadius: 2, marginBottom: spacing.lg },
  modalTitle: { color: colors.textPrimary, fontSize: 22, fontWeight: "900", letterSpacing: -0.5 },
  modalHint: { color: colors.textSecondary, fontSize: 13, marginTop: 4, marginBottom: spacing.md },
  label: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.2, fontWeight: "700", marginBottom: 6, marginTop: spacing.md },
  input: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: spacing.md, color: colors.textPrimary, borderWidth: 1, borderColor: colors.borderSubtle },
  errorText: { color: colors.red, fontSize: 13, marginTop: spacing.md, textAlign: "center" },
  primaryBtn: { backgroundColor: colors.red, borderRadius: radius.md, padding: spacing.md, alignItems: "center", marginTop: spacing.lg },
  primaryBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1.2 },
  cancelBtn: { padding: spacing.md, alignItems: "center" },
  cancelText: { color: colors.textTertiary, fontWeight: "700" },
});
