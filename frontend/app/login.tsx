import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, Alert, ActivityIndicator, ImageBackground,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { colors, spacing, radius } from "../src/theme";

export default function Login() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignIn = async () => {
    setError("");
    if (!username.trim() || !password) {
      setError("Ingresa usuario y contraseña");
      return;
    }
    setLoading(true);
    try {
      const u = await signIn(username.trim().toLowerCase(), password);
      if (u.role === "admin") router.replace("/(admin)/dashboard");
      else if (u.membership_status === "expired" || u.membership_status === "inactive")
        router.replace("/membership-expired");
      else router.replace("/(client)/home");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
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
          <View style={styles.brandRow}>
            <Ionicons name="barbell" size={42} color={colors.red} />
            <Text style={styles.logo}>IRON CLUB</Text>
          </View>
          <Text style={styles.tagline}>MEMBRESÍA PRIVADA · ENTRENAMIENTO ELITE</Text>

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
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  logo: { color: colors.textPrimary, fontSize: 38, fontWeight: "900", letterSpacing: -1 },
  tagline: { color: colors.textSecondary, fontSize: 11, letterSpacing: 2, marginBottom: spacing.xl, fontWeight: "700" },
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
});
