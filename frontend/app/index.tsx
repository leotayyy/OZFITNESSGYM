import React, { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "../src/AuthContext";
import { colors } from "../src/theme";

export default function Index() {
  const { loading, user } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.red} />
      </View>
    );
  }
  if (!user) return <Redirect href="/login" />;
  if (user.role === "admin") return <Redirect href="/(admin)/dashboard" />;
  if (user.membership_status === "expired" || user.membership_status === "inactive") {
    return <Redirect href="/membership-expired" />;
  }
  return <Redirect href="/(client)/home" />;
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
});
