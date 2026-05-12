import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../src/AuthContext";
import { colors, spacing, radius } from "../src/theme";

export default function MembershipExpired() {
  const router = useRouter();
  const { signOut, user } = useAuth();

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <View style={styles.container} testID="membership-expired-screen">
      <View style={styles.iconBubble}>
        <Ionicons name="alert" size={56} color={colors.red} />
      </View>
      <Text style={styles.title}>MEMBRESÍA{"\n"}VENCIDA</Text>
      <Text style={styles.subtitle}>
        Hola {user?.full_name || user?.username}, tu acceso al gimnasio ha expirado.
      </Text>
      <Text style={styles.body}>
        Contacta a recepción para renovar tu plan y recuperar el acceso a tus rutinas.
      </Text>

      <TouchableOpacity
        testID="contact-admin-button"
        style={styles.primaryBtn}
        onPress={() => Linking.openURL("https://wa.me/?text=Hola,%20quiero%20renovar%20mi%20membres%C3%ADa")}
      >
        <Ionicons name="logo-whatsapp" size={20} color="#fff" />
        <Text style={styles.primaryBtnText}>CONTACTAR RECEPCIÓN</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryBtn} onPress={handleLogout} testID="expired-logout-button">
        <Text style={styles.secondaryBtnText}>CERRAR SESIÓN</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  iconBubble: {
    width: 110, height: 110, borderRadius: 60, backgroundColor: colors.redGlow,
    alignItems: "center", justifyContent: "center", marginBottom: spacing.lg,
    borderWidth: 2, borderColor: colors.red,
  },
  title: { color: colors.textPrimary, fontSize: 40, fontWeight: "900", textAlign: "center", letterSpacing: -1, lineHeight: 44 },
  subtitle: { color: colors.textPrimary, fontSize: 16, textAlign: "center", marginTop: spacing.lg },
  body: { color: colors.textSecondary, fontSize: 14, textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.xl, lineHeight: 20 },
  primaryBtn: {
    backgroundColor: colors.red, paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
    borderRadius: radius.md, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md,
  },
  primaryBtnText: { color: "#fff", fontWeight: "900", letterSpacing: 1.5, fontSize: 14 },
  secondaryBtn: { padding: spacing.md },
  secondaryBtnText: { color: colors.textSecondary, fontWeight: "700", letterSpacing: 1.2 },
});
