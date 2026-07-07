import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { api } from "./src/api";
import { EmptyState } from "./src/components/EmptyState";
import { PrimaryButton } from "./src/components/PrimaryButton";
import { colors, shadow } from "./src/theme";
import type { Activation, Country, Service, UserAccount, Wallet } from "./src/types";

type RootTabParamList = {
  Home: undefined;
  History: undefined;
  Wallet: undefined;
  Admin: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

type SessionUser = UserAccount;

function money(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency
  }).format(value);
}

function secondsLeft(expiresAt: string) {
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000));
}

function formatTimer(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function AppShell() {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [countries, setCountries] = useState<Country[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [activations, setActivations] = useState<Activation[]>([]);
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [activeActivation, setActiveActivation] = useState<Activation | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setError(null);
    const [nextCountries, nextWallet, nextActivations, nextUsers] = await Promise.all([
      api.countries(),
      api.wallet(),
      api.activations(),
      currentUser?.role === "admin" ? api.users() : Promise.resolve([])
    ]);
    setCountries(nextCountries);
    setWallet(nextWallet);
    setActivations(nextActivations);
    setUsers(nextUsers);
  }, [currentUser?.role]);

  const loadServices = useCallback(async (countryCode: string) => {
    setServices(await api.services(countryCode));
  }, []);

  const refreshWalletAndHistory = useCallback(async () => {
    const [nextWallet, nextActivations] = await Promise.all([api.wallet(), api.activations()]);
    setWallet(nextWallet);
    setActivations(nextActivations);
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    let mounted = true;
    setLoading(true);
    Promise.all([loadCatalog(), loadServices(selectedCountry)])
      .catch((loadError: Error) => mounted && setError(loadError.message))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [currentUser, loadCatalog, loadServices, selectedCountry]);

  const selectCountry = useCallback(
    (countryCode: string) => {
      setSelectedCountry(countryCode);
      setSelectedService(null);
      setActiveActivation(null);
      loadServices(countryCode).catch((loadError: Error) => setError(loadError.message));
    },
    [loadServices]
  );

  const createActivation = useCallback(async () => {
    if (!selectedService) return;
    setBusy(true);
    setError(null);
    try {
      const activation = await api.createActivation({
        countryCode: selectedService.countryCode,
        serviceId: selectedService.id
      });
      setActiveActivation(activation);
      setSelectedService(null);
      await refreshWalletAndHistory();
    } catch (createError) {
      const message = createError instanceof Error ? createError.message : "Activation failed";
      setError(message);
      Alert.alert("Could not reserve number", message);
    } finally {
      setBusy(false);
    }
  }, [refreshWalletAndHistory, selectedService]);

  const cancelActivation = useCallback(
    async (activationId: string) => {
      setBusy(true);
      try {
        const canceled = await api.cancelActivation(activationId);
        setActiveActivation(canceled);
        await refreshWalletAndHistory();
      } catch (cancelError) {
        const message = cancelError instanceof Error ? cancelError.message : "Cancel failed";
        Alert.alert("Could not cancel", message);
      } finally {
        setBusy(false);
      }
    },
    [refreshWalletAndHistory]
  );

  const copyText = useCallback(async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      Alert.alert("Copied", `${label} copied to clipboard`);
    } catch {
      Alert.alert("Copy manually", value);
    }
  }, []);

  const canAffordSelected = useMemo(() => {
    if (!selectedService || !wallet) return true;
    return wallet.balance >= selectedService.price;
  }, [selectedService, wallet]);

  const login = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();

    try {
      const session = await api.login({ email: cleanEmail, password });
      api.setAuthToken(session.token);
      setCurrentUser(session.user);
      setUsers(session.user.role === "admin" ? await api.users() : []);
    } catch (loginError) {
      const message = loginError instanceof Error ? loginError.message : "Login failed";
      Alert.alert("Login failed", message);
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      Alert.alert("Register failed", "Please enter your name, email, and password.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Register failed", "Password must be at least 6 characters.");
      return;
    }

    try {
      const session = await api.register({ name: cleanName, email: cleanEmail, password });
      api.setAuthToken(session.token);
      setUsers([]);
      setCurrentUser(session.user);
    } catch (registerError) {
      const message = registerError instanceof Error ? registerError.message : "Register failed";
      Alert.alert("Register failed", message);
    }
  }, []);

  const toggleUserStatus = useCallback(
    async (userId: string) => {
      if (currentUser?.id === userId) {
        Alert.alert("Action blocked", "You cannot disable your own active session.");
        return;
      }

      try {
        await api.toggleUserStatus(userId);
        setUsers(await api.users());
      } catch (toggleError) {
        const message = toggleError instanceof Error ? toggleError.message : "Update failed";
        Alert.alert("Could not update user", message);
      }
    },
    [currentUser?.id]
  );

  const deleteUser = useCallback(
    async (userId: string) => {
      if (currentUser?.id === userId) {
        Alert.alert("Action blocked", "You cannot delete your own active session.");
        return;
      }

      try {
        await api.deleteUser(userId);
        setUsers(await api.users());
      } catch (deleteError) {
        const message = deleteError instanceof Error ? deleteError.message : "Delete failed";
        Alert.alert("Could not delete user", message);
      }
    },
    [currentUser?.id]
  );

  const logout = useCallback(() => {
    api.setAuthToken(null);
    setSelectedService(null);
    setActiveActivation(null);
    setUsers([]);
    setCurrentUser(null);
  }, []);

  if (!currentUser) {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen onLogin={login} onRegister={register} />
      </>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingTitle}>Loading SMS Verify Hub</Text>
          <Text style={styles.loadingBody}>Connecting to {api.apiUrl}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const homeScreen = () => (
    <HomeScreen
      activeActivation={activeActivation}
      busy={busy}
      canAffordSelected={canAffordSelected}
      cancelActivation={cancelActivation}
      copyText={copyText}
      countries={countries}
      createActivation={createActivation}
      error={error}
      selectedCountry={selectedCountry}
      selectedService={selectedService}
      selectCountry={selectCountry}
      services={services}
      setActiveActivation={setActiveActivation}
      setSelectedService={setSelectedService}
      wallet={wallet}
    />
  );

  return (
    <>
      <StatusBar style="dark" />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.muted2,
            tabBarStyle: styles.tabBar,
            tabBarLabelStyle: styles.tabLabel,
            tabBarIcon: ({ color, size }) => {
              const icons: Record<keyof RootTabParamList, string> = {
                Home: "H",
                History: "R",
                Wallet: "$",
                Admin: "A",
                Settings: "*"
              };
              return <Text style={{ color, fontSize: size, fontWeight: "900" }}>{icons[route.name]}</Text>;
            }
          })}
        >
          <Tab.Screen name="Home" component={homeScreen} />
          <Tab.Screen name="History">
            {() => (
              <HistoryScreen
                activations={activations}
                copyText={copyText}
                refresh={refreshWalletAndHistory}
              />
            )}
          </Tab.Screen>
          <Tab.Screen name="Wallet">
            {() => <WalletScreen wallet={wallet} activations={activations} />}
          </Tab.Screen>
          {currentUser.role === "admin" ? (
            <Tab.Screen name="Admin">
              {() => (
                <AdminScreen
                  activations={activations}
                  countries={countries}
                  refresh={refreshWalletAndHistory}
                  selectedCountry={selectedCountry}
                  services={services}
                  user={currentUser}
                  users={users}
                  wallet={wallet}
                  onDeleteUser={deleteUser}
                  onLogout={logout}
                  onToggleUserStatus={toggleUserStatus}
                />
              )}
            </Tab.Screen>
          ) : null}
          <Tab.Screen name="Settings">
            {() => <SettingsScreen user={currentUser} onLogout={logout} />}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </>
  );
}

function LoginScreen({
  onLogin,
  onRegister
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
}) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = () => {
    if (isRegistering) {
      void onRegister(name, email, password);
      return;
    }

    void onLogin(email, password);
  };

  return (
    <SafeAreaView style={styles.centerScreen}>
      <View style={styles.loginCard}>
        <View style={styles.loginMark}>
          <Text style={styles.loginMarkText}>S</Text>
        </View>
        <Text style={styles.loginTitle}>
          {isRegistering ? "Create account" : "SMS Verify Hub"}
        </Text>
        <Text style={styles.loginBody}>
          {isRegistering
            ? "Register a user account to reserve numbers and receive verification codes."
            : "Sign in to reserve numbers, receive verification codes, and manage your account."}
        </Text>
        {isRegistering ? (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Name</Text>
            <TextInput
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.muted2}
              style={styles.input}
              value={name}
            />
          </View>
        ) : null}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Email</Text>
          <TextInput
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="admin@company.com"
            placeholderTextColor={colors.muted2}
            style={styles.input}
            value={email}
          />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={colors.muted2}
            secureTextEntry
            style={styles.input}
            value={password}
          />
        </View>
        <PrimaryButton
          icon={isRegistering ? "person-add-outline" : "lock-closed-outline"}
          label={isRegistering ? "Register" : "Login"}
          onPress={submit}
        />
        <Pressable
          onPress={() => setIsRegistering((value) => !value)}
          style={styles.authSwitchButton}
        >
          <Text style={styles.authSwitchText}>
            {isRegistering ? "Already have an account? Login" : "Need an account? Register"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

type HomeProps = {
  activeActivation: Activation | null;
  busy: boolean;
  canAffordSelected: boolean;
  cancelActivation: (id: string) => Promise<void>;
  copyText: (value: string, label: string) => Promise<void>;
  countries: Country[];
  createActivation: () => Promise<void>;
  error: string | null;
  selectedCountry: string;
  selectedService: Service | null;
  selectCountry: (countryCode: string) => void;
  services: Service[];
  setActiveActivation: (activation: Activation | null) => void;
  setSelectedService: (service: Service | null) => void;
  wallet: Wallet | null;
};

function HomeScreen(props: HomeProps) {
  if (props.activeActivation) {
    return (
      <ActivationScreen
        activation={props.activeActivation}
        busy={props.busy}
        cancelActivation={props.cancelActivation}
        copyText={props.copyText}
        setActiveActivation={props.setActiveActivation}
      />
    );
  }

  if (props.selectedService) {
    return (
      <ServiceDetailScreen
        busy={props.busy}
        canAfford={props.canAffordSelected}
        createActivation={props.createActivation}
        goBack={() => props.setSelectedService(null)}
        service={props.selectedService}
        wallet={props.wallet}
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header wallet={props.wallet} />
        {props.error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.inlineIcon}>!</Text>
            <Text style={styles.errorText}>{props.error}</Text>
          </View>
        ) : null}
        <Text style={styles.sectionTitle}>Choose country</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.countryRail}>
          {props.countries.map((country) => (
            <Pressable
              key={country.code}
              onPress={() => props.selectCountry(country.code)}
              style={[
                styles.countryChip,
                props.selectedCountry === country.code && styles.countryChipActive
              ]}
            >
              <Text style={styles.countryFlag}>{country.flag}</Text>
              <Text style={styles.countryName}>{country.name}</Text>
              <Text style={styles.countryCount}>{country.availableCount} nums</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Available services</Text>
          <Text style={styles.sectionHint}>{props.services.length} ready now</Text>
        </View>
        <FlatList
          data={props.services}
          keyExtractor={(service) => `${service.countryCode}-${service.id}`}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <ServiceRow service={item} onPress={() => props.setSelectedService(item)} />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="file-tray-outline"
              title="No services yet"
              body="Switch country or try again when provider inventory refreshes."
            />
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Header({ wallet }: { wallet: Wallet | null }) {
  return (
    <View style={styles.heroPanel}>
      <View style={styles.heroTop}>
        <View>
          <Text style={styles.kicker}>SMS Verify Hub</Text>
          <Text style={styles.title}>Temporary numbers for legitimate verification</Text>
        </View>
        <View style={styles.balancePill}>
          <Text style={styles.balanceLabel}>Account balance</Text>
          <Text style={styles.balanceValue}>
            {wallet ? money(wallet.balance, wallet.currency) : "$0.00"}
          </Text>
        </View>
      </View>
      <Text style={styles.heroBody}>
        Reserve a second number, wait for the code, then copy the OTP into your signup flow.
      </Text>
    </View>
  );
}

function ServiceRow({ service, onPress }: { service: Service; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.serviceRow, pressed && styles.pressed]}>
      <View style={styles.serviceIcon}>
        <Text style={styles.serviceIconText}>{service.icon}</Text>
      </View>
      <View style={styles.serviceBody}>
        <Text style={styles.serviceName}>{service.name}</Text>
        <Text style={styles.serviceMeta}>
          {service.countryCode} - {service.availableCount} numbers - about{" "}
          {service.estimatedWaitSeconds}s
        </Text>
      </View>
      <View style={styles.priceBox}>
        <Text style={styles.price}>{money(service.price)}</Text>
        <Text style={styles.chevron}>&gt;</Text>
      </View>
    </Pressable>
  );
}

function ServiceDetailScreen({
  busy,
  canAfford,
  createActivation,
  goBack,
  service,
  wallet
}: {
  busy: boolean;
  canAfford: boolean;
  createActivation: () => Promise<void>;
  goBack: () => void;
  service: Service;
  wallet: Wallet | null;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={goBack} style={styles.backButton}>
          <Text style={styles.backIcon}>&lt;</Text>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
        <View style={styles.detailPanel}>
          <View style={styles.detailIcon}>
            <Text style={styles.detailIconText}>{service.icon}</Text>
          </View>
          <Text style={styles.detailTitle}>{service.name} verification</Text>
          <Text style={styles.detailBody}>
            Reserve one temporary number in {service.countryCode}. The SMS provider usually
            delivers an OTP in about {service.estimatedWaitSeconds} seconds.
          </Text>
          <View style={styles.detailGrid}>
            <Metric label="Price" value={money(service.price)} />
            <Metric label="Inventory" value={`${service.availableCount}`} />
            <Metric label="Balance" value={wallet ? money(wallet.balance, wallet.currency) : "$0.00"} />
          </View>
          {!canAfford ? (
            <View style={styles.errorBanner}>
              <Text style={styles.inlineIcon}>$</Text>
              <Text style={styles.errorText}>Account balance is too low for this activation.</Text>
            </View>
          ) : null}
          <PrimaryButton
            disabled={busy || !canAfford}
            icon="call-outline"
            label={busy ? "Reserving..." : "Reserve number"}
            onPress={createActivation}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ActivationScreen({
  activation,
  busy,
  cancelActivation,
  copyText,
  setActiveActivation
}: {
  activation: Activation;
  busy: boolean;
  cancelActivation: (id: string) => Promise<void>;
  copyText: (value: string, label: string) => Promise<void>;
  setActiveActivation: (activation: Activation | null) => void;
}) {
  const [current, setCurrent] = useState(activation);
  const [left, setLeft] = useState(secondsLeft(activation.expiresAt));

  useEffect(() => {
    setCurrent(activation);
  }, [activation]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLeft(secondsLeft(current.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [current.expiresAt]);

  useEffect(() => {
    if (current.status !== "waiting") return;
    const timer = setInterval(() => {
      api
        .activation(current.id)
        .then((next) => {
          setCurrent(next);
          setActiveActivation(next);
        })
        .catch(() => undefined);
    }, 2500);
    return () => clearInterval(timer);
  }, [current.id, current.status, setActiveActivation]);

  const statusCopy: Record<string, string> = {
    waiting: "Waiting for SMS",
    received: "OTP received",
    timeout: "Timed out",
    canceled: "Canceled"
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => setActiveActivation(null)} style={styles.backButton}>
          <Text style={styles.backIcon}>&lt;</Text>
          <Text style={styles.backLabel}>Catalog</Text>
        </Pressable>
        <View style={styles.waitPanel}>
          <Text style={styles.kicker}>{statusCopy[current.status]}</Text>
          <Text style={styles.timer}>{formatTimer(left)}</Text>
          <Text style={styles.detailBody}>
            Use this number only for legitimate verification. The SMS provider releases the OTP
            automatically when it is ready.
          </Text>
          <View style={styles.copyCard}>
            <Text style={styles.copyLabel}>Phone number</Text>
            <Text style={styles.copyValue}>{current.phoneNumber}</Text>
            <PrimaryButton
              icon="copy-outline"
              label="Copy number"
              onPress={() => copyText(current.phoneNumber, "Phone number")}
              tone="secondary"
            />
          </View>
          <View style={styles.copyCard}>
            <Text style={styles.copyLabel}>OTP code</Text>
            <Text style={styles.otpValue}>{current.otpCode ?? "Waiting..."}</Text>
            <PrimaryButton
              disabled={!current.otpCode}
              icon="key-outline"
              label="Copy OTP"
              onPress={() => current.otpCode && copyText(current.otpCode, "OTP")}
              tone="secondary"
            />
          </View>
          {current.status === "waiting" ? (
            <PrimaryButton
              disabled={busy}
              icon="close-circle-outline"
              label={busy ? "Canceling..." : "Cancel and refund"}
              onPress={() => cancelActivation(current.id)}
              tone="danger"
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HistoryScreen({
  activations,
  copyText,
  refresh
}: {
  activations: Activation[];
  copyText: (value: string, label: string) => Promise<void>;
  refresh: () => Promise<void>;
}) {
  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.titleSmall}>Activation history</Text>
        {activations.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No activations yet"
            body="Reserve a number from the catalog to see it here."
          />
        ) : (
          activations.map((activation) => (
            <View key={activation.id} style={styles.historyRow}>
              <View>
                <Text style={styles.serviceName}>
                  {activation.serviceId} - {activation.countryCode}
                </Text>
                <Text style={styles.serviceMeta}>{activation.phoneNumber}</Text>
                <Text style={styles.serviceMeta}>
                  {activation.status} - {money(activation.price)}
                </Text>
              </View>
              {activation.otpCode ? (
                <Pressable
                  onPress={() => copyText(activation.otpCode ?? "", "OTP")}
                  style={styles.otpChip}
                >
                  <Text style={styles.otpChipIcon}>C</Text>
                  <Text style={styles.otpChipText}>{activation.otpCode}</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function WalletScreen({
  activations,
  wallet
}: {
  activations: Activation[];
  wallet: Wallet | null;
}) {
  const spent = activations
    .filter((activation) => activation.status !== "canceled")
    .reduce((total, activation) => total + activation.price, 0);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.titleSmall}>Wallet</Text>
        <View style={styles.walletPanel}>
          <Text style={styles.balanceLabel}>Credit balance</Text>
          <Text style={styles.walletValue}>{wallet ? money(wallet.balance, wallet.currency) : "$0.00"}</Text>
          <Text style={styles.detailBody}>
            Google Play Billing will manage credit purchases after product IDs and Play Console
            access are ready.
          </Text>
        </View>
        <View style={styles.detailGrid}>
          <Metric label="Activations" value={`${activations.length}`} />
          <Metric label="Spend" value={money(spent)} />
          <Metric
            label="Refunded"
            value={`${activations.filter((activation) => activation.status === "canceled").length}`}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function AdminScreen({
  activations,
  countries,
  refresh,
  selectedCountry,
  services,
  user,
  users,
  wallet,
  onDeleteUser,
  onLogout,
  onToggleUserStatus
}: {
  activations: Activation[];
  countries: Country[];
  refresh: () => Promise<void>;
  selectedCountry: string;
  services: Service[];
  user: SessionUser;
  users: UserAccount[];
  wallet: Wallet | null;
  onDeleteUser: (userId: string) => Promise<void>;
  onLogout: () => void;
  onToggleUserStatus: (userId: string) => Promise<void>;
}) {
  const totalInventory = countries.reduce((total, country) => total + country.availableCount, 0);
  const waitingCount = activations.filter((activation) => activation.status === "waiting").length;
  const receivedCount = activations.filter((activation) => activation.status === "received").length;
  const recentActivations = activations.slice(0, 4);
  const activeUserCount = users.filter((account) => account.status === "active").length;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.adminHeader}>
          <View>
            <Text style={styles.kicker}>Admin</Text>
            <Text style={styles.titleSmall}>Control room</Text>
            <Text style={styles.serviceMeta}>{user.email}</Text>
          </View>
          <Pressable onPress={onLogout} style={styles.logoutButton}>
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
        </View>

        <View style={styles.detailGrid}>
          <Metric label="Balance" value={wallet ? money(wallet.balance, wallet.currency) : "$0.00"} />
          <Metric label="Inventory" value={`${totalInventory}`} />
          <Metric label="Users" value={`${users.length}`} />
        </View>

        <View style={styles.adminPanel}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Provider status</Text>
            <Pressable onPress={() => refresh().catch(() => undefined)} style={styles.refreshButton}>
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <View style={styles.serviceBody}>
              <Text style={styles.serviceName}>Local provider online</Text>
              <Text style={styles.serviceMeta}>
                HeroSMS credentials can switch live inventory on when approved.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.adminPanel}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>User management</Text>
            <Text style={styles.sectionHint}>
              {activeUserCount} active / {users.length - activeUserCount} disabled
            </Text>
          </View>
          {users.map((account) => {
            const isCurrentUser = account.id === user.id;
            return (
              <View key={account.id} style={styles.userRow}>
                <View style={styles.userAvatar}>
                  <Text style={styles.userAvatarText}>{account.name.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={styles.serviceBody}>
                  <Text style={styles.serviceName}>{account.name}</Text>
                  <Text style={styles.serviceMeta}>{account.email}</Text>
                  <Text style={styles.serviceMeta}>
                    {account.role} - created {account.createdAt}
                  </Text>
                </View>
                <View style={styles.userActions}>
                  <Text
                    style={[
                      styles.userStatusBadge,
                      account.status === "disabled" && styles.userStatusBadgeDisabled
                    ]}
                  >
                    {isCurrentUser ? "current" : account.status}
                  </Text>
                  <Pressable
                    disabled={isCurrentUser}
                    onPress={() => void onToggleUserStatus(account.id)}
                    style={[styles.miniButton, isCurrentUser && styles.actionDisabled]}
                  >
                    <Text style={styles.miniButtonText}>
                      {account.status === "active" ? "Disable" : "Enable"}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={isCurrentUser}
                    onPress={() => void onDeleteUser(account.id)}
                    style={[styles.miniDangerButton, isCurrentUser && styles.actionDisabled]}
                  >
                    <Text style={styles.miniDangerText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.adminPanel}>
          <Text style={styles.sectionTitle}>Inventory by country</Text>
          {countries.map((country) => (
            <View key={country.code} style={styles.adminRow}>
              <Text style={styles.countryFlag}>{country.flag}</Text>
              <View style={styles.serviceBody}>
                <Text style={styles.serviceName}>{country.name}</Text>
                <Text style={styles.serviceMeta}>
                  {country.code === selectedCountry ? services.length : 0} services loaded
                </Text>
              </View>
              <Text style={styles.adminValue}>{country.availableCount}</Text>
            </View>
          ))}
        </View>

        <View style={styles.adminPanel}>
          <Text style={styles.sectionTitle}>Activation monitor</Text>
          <View style={styles.detailGrid}>
            <Metric label="Received" value={`${receivedCount}`} />
            <Metric label="Waiting" value={`${waitingCount}`} />
            <Metric
              label="Canceled"
              value={`${activations.filter((activation) => activation.status === "canceled").length}`}
            />
          </View>
          {recentActivations.length === 0 ? (
            <EmptyState
              icon="shield-checkmark-outline"
              title="No activity yet"
              body="New reservations will appear here for admin review."
            />
          ) : (
            recentActivations.map((activation) => (
              <View key={activation.id} style={styles.adminRow}>
                <View style={styles.serviceBody}>
                  <Text style={styles.serviceName}>
                    {activation.serviceId} - {activation.countryCode}
                  </Text>
                  <Text style={styles.serviceMeta}>{activation.phoneNumber}</Text>
                </View>
                <Text style={styles.statusBadge}>{activation.status}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingsScreen({
  user,
  onLogout
}: {
  user: SessionUser;
  onLogout: () => void;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.titleSmall}>Settings and legal</Text>
        <View style={styles.legalBlock}>
          <Text style={styles.legalTitle}>Account</Text>
          <Text style={styles.legalBody}>
            {user.name} - {user.email} ({user.role})
          </Text>
          <Pressable onPress={onLogout} style={styles.logoutButton}>
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
        </View>
        <View style={styles.legalBlock}>
          <Text style={styles.legalTitle}>Acceptable use</Text>
          <Text style={styles.legalBody}>
            SMS Verify Hub is for legitimate verification workflows. Do not use it for spam,
            harassment, impersonation, fraud, or violating another service's terms.
          </Text>
        </View>
        <View style={styles.legalBlock}>
          <Text style={styles.legalTitle}>Privacy</Text>
          <Text style={styles.legalBody}>
            Local mode stores activation history on the API server. Production mode will
            add account deletion, data export, consent records, and provider retention controls.
          </Text>
        </View>
        <View style={styles.legalBlock}>
          <Text style={styles.legalTitle}>Provider status</Text>
          <Text style={styles.legalBody}>
            Current provider: local. HeroSMS integration is prepared in the backend adapter and
            will be enabled after credentials are approved.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export default function App() {
  return <AppShell />;
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
    flex: 1
  },
  centerScreen: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "center",
    padding: 24
  },
  content: {
    gap: 18,
    padding: 18,
    paddingBottom: 104
  },
  loadingBlock: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
    padding: 24,
    width: "100%"
  },
  loadingTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800"
  },
  loadingBody: {
    color: colors.muted,
    textAlign: "center"
  },
  loginCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 24,
    borderWidth: 1,
    gap: 14,
    padding: 22,
    width: "100%",
    ...shadow
  },
  loginMark: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 18,
    height: 58,
    justifyContent: "center",
    width: 58
  },
  loginMarkText: {
    color: colors.accentDark,
    fontSize: 26,
    fontWeight: "900"
  },
  loginTitle: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 32
  },
  loginBody: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22
  },
  inputGroup: {
    gap: 7
  },
  inputLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "800"
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 15,
    minHeight: 50,
    paddingHorizontal: 14
  },
  authSwitchButton: {
    alignItems: "center",
    paddingVertical: 6
  },
  authSwitchText: {
    color: colors.accentDark,
    fontWeight: "900"
  },
  heroPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    ...shadow
  },
  heroTop: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between"
  },
  kicker: {
    color: colors.accentDark,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 8,
    textTransform: "uppercase"
  },
  title: {
    color: colors.ink,
    flexShrink: 1,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 32,
    maxWidth: 250
  },
  titleSmall: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 31
  },
  heroBody: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 14
  },
  balancePill: {
    alignItems: "flex-end",
    backgroundColor: colors.surfaceAlt,
    borderRadius: 16,
    minWidth: 120,
    padding: 12
  },
  balanceLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  balanceValue: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 3
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900"
  },
  sectionHint: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700"
  },
  countryRail: {
    marginHorizontal: -18,
    paddingLeft: 18
  },
  countryChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    marginRight: 10,
    minHeight: 104,
    padding: 14,
    width: 152
  },
  countryChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent
  },
  countryFlag: {
    color: colors.accentDark,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10
  },
  countryName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "800"
  },
  countryCount: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5
  },
  serviceRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginBottom: 10,
    padding: 14
  },
  pressed: {
    transform: [{ translateY: 1 }]
  },
  serviceIcon: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
    height: 46,
    justifyContent: "center",
    width: 46
  },
  serviceIconText: {
    color: colors.accentDark,
    fontSize: 19,
    fontWeight: "900"
  },
  serviceBody: {
    flex: 1
  },
  serviceName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "800",
    textTransform: "capitalize"
  },
  serviceMeta: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
    marginTop: 3
  },
  priceBox: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4
  },
  price: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900"
  },
  errorBanner: {
    alignItems: "center",
    backgroundColor: "#fff7ed",
    borderColor: "#fed7aa",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    padding: 12
  },
  errorText: {
    color: colors.warning,
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  inlineIcon: {
    color: colors.warning,
    fontSize: 16,
    fontWeight: "900"
  },
  chevron: {
    color: colors.muted2,
    fontSize: 18,
    fontWeight: "900"
  },
  backButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  backIcon: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900"
  },
  backLabel: {
    color: colors.ink,
    fontWeight: "800"
  },
  detailPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    gap: 16,
    padding: 18,
    ...shadow
  },
  detailIcon: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 18,
    height: 58,
    justifyContent: "center",
    width: 58
  },
  detailIconText: {
    color: colors.accentDark,
    fontSize: 24,
    fontWeight: "900"
  },
  detailTitle: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 30
  },
  detailBody: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22
  },
  detailGrid: {
    flexDirection: "row",
    gap: 10
  },
  metric: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 16,
    flex: 1,
    padding: 12
  },
  metricValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900"
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4
  },
  waitPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 24,
    borderWidth: 1,
    gap: 16,
    padding: 18,
    ...shadow
  },
  timer: {
    color: colors.ink,
    fontSize: 54,
    fontWeight: "900",
    letterSpacing: 0
  },
  copyCard: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 18,
    gap: 10,
    padding: 14
  },
  copyLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  copyValue: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900"
  },
  otpValue: {
    color: colors.accentDark,
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: 3
  },
  historyRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 14
  },
  otpChip: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  otpChipIcon: {
    color: colors.accentDark,
    fontSize: 13,
    fontWeight: "900"
  },
  otpChipText: {
    color: colors.accentDark,
    fontWeight: "900"
  },
  walletPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    gap: 10,
    padding: 18,
    ...shadow
  },
  walletValue: {
    color: colors.ink,
    fontSize: 48,
    fontWeight: "900",
    letterSpacing: 0
  },
  adminHeader: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 18,
    ...shadow
  },
  logoutButton: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  logoutText: {
    color: "#991b1b",
    fontWeight: "900"
  },
  adminPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
    padding: 16
  },
  refreshButton: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  refreshText: {
    color: colors.accentDark,
    fontWeight: "900"
  },
  statusRow: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
    flexDirection: "row",
    gap: 10,
    padding: 12
  },
  statusDot: {
    backgroundColor: colors.accent,
    borderRadius: 7,
    height: 14,
    width: 14
  },
  adminRow: {
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    flexDirection: "row",
    gap: 12,
    padding: 12
  },
  userRow: {
    alignItems: "flex-start",
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    flexDirection: "row",
    gap: 12,
    padding: 12
  },
  userAvatar: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
    height: 42,
    justifyContent: "center",
    width: 42
  },
  userAvatarText: {
    color: colors.accentDark,
    fontSize: 17,
    fontWeight: "900"
  },
  userActions: {
    alignItems: "flex-end",
    gap: 7,
    minWidth: 82
  },
  userStatusBadge: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.accentDark,
    fontSize: 11,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
    textTransform: "capitalize"
  },
  userStatusBadgeDisabled: {
    color: colors.muted
  },
  miniButton: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7
  },
  miniButtonText: {
    color: colors.accentDark,
    fontSize: 12,
    fontWeight: "900"
  },
  miniDangerButton: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7
  },
  miniDangerText: {
    color: "#991b1b",
    fontSize: 12,
    fontWeight: "900"
  },
  actionDisabled: {
    opacity: 0.45
  },
  adminValue: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900"
  },
  statusBadge: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 6,
    textTransform: "capitalize"
  },
  legalBlock: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 7,
    padding: 16
  },
  legalTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "900"
  },
  legalBody: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    height: 76,
    paddingBottom: 12,
    paddingTop: 8
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "800"
  }
});
