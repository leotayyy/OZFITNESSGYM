import React, { useState, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, ActivityIndicator, ImageBackground, Linking, Image,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { api, saveToken } from "../src/api";
import { colors, spacing, radius } from "../src/theme";

type ExpiredInfo = { full_name?: string; username?: string; expiration_date?: string; message: string };

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "2-digit" });
}

export default function Login() {
  const router = useRouter();
  const { signIn, refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState<ExpiredInfo | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  // setup form fields
  const [setupUsername, setSetupUsername] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupName, setSetupName] = useState("");
  const [setupConfirm, setSetupConfirm] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/auth/has-admin");
        setNeedsSetup(!data.has_admin);
      } catch {
        setNeedsSetup(false);
      }
    })();
  }, []);

  const handleSignIn = async () => {
    setError(""); setExpired(null);
    if (!username.trim() || !password) {
      setError("Ingresa usuario y contraseña");
      return;
    }
    setLoading(true);
    try {
      const u = await signIn(username.trim().toLowerCase(), password);
      if (u.role === "admin") router.replace("/(admin)/dashboard");
      else router.replace("/(client)/home");
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      if (detail && typeof detail === "object" && detail.code === "MEMBERSHIP_EXPIRED") {
        setExpired(detail);
      } else {
        setError(typeof detail === "string" ? detail : "Error al iniciar sesión");
      }
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setExpired(null); setUsername(""); setPassword(""); };

  const handleSetup = async () => {
    setError("");
    if (!setupUsername.trim() || setupUsername.trim().length < 3) { setError("Usuario mínimo 3 caracteres"); return; }
    if (!setupPassword || setupPassword.length < 4) { setError("Contraseña mínimo 4 caracteres"); return; }
    if (setupPassword !== setupConfirm) { setError("Las contraseñas no coinciden"); return; }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/setup", {
        username: setupUsername.trim().toLowerCase(),
        password: setupPassword,
        full_name: setupName.trim() || setupUsername.trim(),
      });
      await saveToken(data.access_token);
      await refresh();
      router.replace("/(admin)/dashboard");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo crear admin");
    }
    setLoading(false);
  };

  return (
    <ImageBackground
      source={{ uri: "https://images.unsplash.com/photo-1746386519897-457c4bd74a20?w=1080" }}
      style={styles.bg}
      imageStyle={{ opacity: 0.35 }}
    >
      <View style={styles.overlay} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.kbd}
      >
        <View style={styles.content}>
          <View style={styles.brandWrap}>
            <View style={styles.logoFrame}>
              <Image
                source={require("../assets/images/oz-fitness-logo.png")}
                style={styles.logoImg}
                resizeMode="contain"
              />
            </View>
            <View style={styles.divider} />
            <Text style={styles.tagline}>OZ FITNESS GYM · ENTRENAMIENTO ELITE</Text>
          </View>

          {expired ? (
            <View style={styles.alertCard} testID="expired-alert">
              <View style={styles.alertIconWrap}>
                <Ionicons name="lock-closed" size={32} color={colors.red} />
              </View>
              <Text style={styles.alertTitle}>ACCESO BLOQUEADO</Text>
              <Text style={styles.alertSubtitle}>
                {expired.full_name ? `Hola ${expired.full_name},` : "Hola,"}
              </Text>
              <Text style={styles.alertBody}>{expired.message}</Text>

              <View style={styles.dateRow}>
                <Ionicons name="calendar" size={16} color={colors.red} />
                <Text style={styles.dateLabel}>Venció el</Text>
                <Text style={styles.dateValue} testID="expired-date">{formatDate(expired.expiration_date)}</Text>
              </View>

              <TouchableOpacity onPress={reset} style={[styles.tryAgain, { marginTop: spacing.lg }]}>
                <Text style={styles.tryAgainText}>VOLVER AL LOGIN</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>USUARIO</Text>
              <TextInput
                testID="login-username-input"
                style={styles.input}
                placeholder="tu_nombre"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
                value={username}
                onChangeText={setUsername}
              />

              <Text style={[styles.label, { marginTop: spacing.md }]}>CONTRASEÑA</Text>
              <TextInput
                testID="login-password-input"
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={colors.textTertiary}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <TouchableOpacity
                testID="login-submit-button"
                style={[styles.button, loading && { opacity: 0.6 }]}
                onPress={handleSignIn}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>INICIAR SESIÓN</Text>
                )}
              </TouchableOpacity>
              <Text style={styles.hint}>Acceso exclusivo para miembros activos</Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: colors.bg },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,10,10,0.7)" },
  kbd: { flex: 1 },
  content: { flex: 1, justifyContent: "center", padding: spacing.lg },
  brandWrap: { alignItems: "center", marginBottom: spacing.xl },
  logoFrame: {
    width: 240, height: 110, alignItems: "center", justifyContent: "center",
    backgroundColor: "#000", borderRadius: radius.lg,
    borderWidth: 1, borderColor: "rgba(255, 59, 48, 0.4)",
    shadowColor: colors.red, shadowOpacity: 0.6, shadowRadius: 28, shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  logoImg: { width: "100%", height: "100%" },
  divider: { width: 70, height: 2, backgroundColor: colors.red, marginTop: spacing.md, borderRadius: 1 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  logo: { color: colors.textPrimary, fontSize: 38, fontWeight: "900", letterSpacing: -1 },
  tagline: { color: colors.textSecondary, fontSize: 11, letterSpacing: 2, marginTop: spacing.md, fontWeight: "700", textAlign: "center" },
  form: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  label: { color: colors.textSecondary, fontSize: 11, letterSpacing: 1.5, fontWeight: "700", marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: spacing.md,
    color: colors.textPrimary, fontSize: 16, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  error: { color: colors.red, fontSize: 13, marginTop: spacing.md, textAlign: "center" },
  button: {
    backgroundColor: colors.red, borderRadius: radius.md, paddingVertical: spacing.md,
    alignItems: "center", marginTop: spacing.lg,
  },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "900", letterSpacing: 1.5 },
  hint: { color: colors.textTertiary, fontSize: 12, textAlign: "center", marginTop: spacing.md },

  alertCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.red, alignItems: "center",
  },
  alertIconWrap: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.redGlow,
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.red, marginBottom: spacing.md,
  },
  alertTitle: { color: colors.red, fontSize: 20, fontWeight: "900", letterSpacing: 1.5 },
  alertSubtitle: { color: colors.textPrimary, fontSize: 15, fontWeight: "700", marginTop: spacing.sm },
  alertBody: { color: colors.textSecondary, fontSize: 13, textAlign: "center", lineHeight: 19, marginTop: spacing.sm },
  dateRow: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md,
    backgroundColor: colors.surfaceElevated, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  dateLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  dateValue: { color: colors.textPrimary, fontSize: 12, fontWeight: "800", letterSpacing: 0.3 },
  alertCta: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: colors.red, paddingVertical: spacing.md, paddingHorizontal: spacing.lg,
    borderRadius: radius.md, marginTop: spacing.lg, alignSelf: "stretch",
  },
  alertCtaText: { color: "#fff", fontWeight: "900", letterSpacing: 1.3, fontSize: 13 },
  tryAgain: { padding: spacing.md, marginTop: 4 },
  tryAgainText: { color: colors.textTertiary, fontWeight: "700", letterSpacing: 1.2, fontSize: 12 },
  setupTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: "900", letterSpacing: 1, marginTop: 8 },
  setupBody: { color: colors.textSecondary, fontSize: 12, textAlign: "center", marginTop: 6 },
});

