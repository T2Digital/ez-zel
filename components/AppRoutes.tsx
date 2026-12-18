import React, { useEffect, useRef, Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAppStore } from "../services/store";
import { Loader2, Fingerprint, ShieldCheck, Clock, LogOut, RefreshCw } from "lucide-react";
import { shadowDB, UserProfile } from "../services/dbService";
import { isMasterAdminEmail } from "../services/adminIdentity";

const buildGuestFallbackProfile = (): UserProfile => {
  let brandName = "شريك T2OS";
  let brandSlug = "partner";
  try {
    const trialRaw = localStorage.getItem("t2_active_trial_brand");
    if (trialRaw) {
      const parsed = JSON.parse(trialRaw);
      if (parsed?.name) brandName = String(parsed.name);
      if (parsed?.slug || parsed?.id) brandSlug = String(parsed.slug || parsed.id);
    }
  } catch {
    // ignore storage errors
  }
  const cleanCode = brandSlug.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6) || "T2OS";
  const cleanEmailSlug = (brandSlug || "visitor").replace(/[^a-z0-9_-]/gi, "") || "visitor";
  return {
    email: `${cleanEmailSlug}@trial.t2os.app`,
    phone: "GUEST",
    name: brandName,
    tier: "lite",
    status: "active",
    joinedAt: Date.now(),
    affiliate: {
      isMarketer: true,
      referralCode: `T2-${cleanCode}`,
      totalEarnings: 0,
      referralsCount: 0,
      payoutHistory: [],
    },
  };
};

const isGuestOrTrialProfile = (u: UserProfile | null): boolean =>
  Boolean(!u || u.phone === "GUEST" || String(u.email || "").endsWith("@trial.t2os.app"));

const GuestSafeRoute: React.FC<{
  user: UserProfile | null;
  syncToStore?: boolean;
  children: (effectiveUser: UserProfile) => React.ReactNode;
}> = ({ user, syncToStore = false, children }) => {
  const fallbackRef = useRef<UserProfile | null>(null);
  if (!fallbackRef.current) {
    fallbackRef.current = buildGuestFallbackProfile();
  }
  const effectiveUser = user || fallbackRef.current;

  useEffect(() => {
    if (!user) {
      useAppStore.setState({
        isAppLocked: false,
        ...(syncToStore ? { user: effectiveUser } : {}),
      });
    } else if (isGuestOrTrialProfile(user) && useAppStore.getState().isAppLocked) {
      useAppStore.setState({ isAppLocked: false });
    }
  }, [user, syncToStore, effectiveUser]);

  if (syncToStore && !user) {
    return (
      <div className="fixed inset-0 bg-transparent flex flex-col items-center justify-center text-white font-['Cairo']">
        <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
      </div>
    );
  }

  return <>{children(effectiveUser)}</>;
};

const ChatInterface = lazy(() => import("./ChatInterface"));
const Pricing = lazy(() => import("./Pricing"));
const Auth = lazy(() => import("./Auth"));
const Payment = lazy(() => import("./Payment"));
const AdminDashboard = lazy(() => import("./AdminDashboard"));
const SecurityGate = lazy(() => import("./SecurityGate"));
const AffiliateDashboard = lazy(() => import("./AffiliateDashboard"));
const Dashboard = lazy(() => import("./Dashboard"));
const CommandCenter = lazy(() => import("./CommandCenter"));
const WorkspaceExplorer = lazy(() => import("./WorkspaceExplorer"));
const AssistantWidget = lazy(() => import("./AssistantWidget").then(m => ({ default: m.AssistantWidget })));
const ClientPortalView = lazy(() => import("./ClientPortalView").then(m => ({ default: m.ClientPortalView })));
const CommandWallTL = lazy(() => import("./CommandWallTL").then(m => ({ default: m.CommandWallTL })));
const CommandWallMatrix = lazy(() => import("./CommandWallMatrix").then(m => ({ default: m.CommandWallMatrix })));
const JarvisBattleStationModal = lazy(() =>
  import("./JarvisBattleStationModal").then(m => ({ default: m.JarvisBattleStationModal }))
);

const ClientPortalRoute: React.FC = () => {
  const { slug = "" } = useParams();
  return <ClientPortalView slug={slug} />;
};

export const AppRoutes: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isNavigatingRef = useRef(false);

  const {
    user,
    view,
    selectedPlan,
    billingCycle,
    authDefaultTab,
    isAffiliateRegistration,
    isCheckingStatus,
    dashboardAction,
    isAppLocked,
    isAuthReady,
    setView,
    setUser,
    setBillingCycle,
    setSelectedPlan,
    setAuthDefaultTab,
    setIsAffiliateRegistration,
    setDashboardAction,
    setIsAppLocked,
    handleAuthSuccess,
    handleLogout,
    handleGuestAccess,
    handleAdminLogin,
    handleUpgradeRequest,
    handleStartAffiliate,
    checkStatusManual,
  } = useAppStore();

  const pathMapping: Record<string, string> = {
    dashboard: "/",
    chat: "/chat",
    pricing: "/pricing",
    auth: "/auth",
    payment: "/payment",
    admin: "/admin",
    workspace: "/workspace",
    affiliate: "/affiliate",
    widget: "/widget",
    pending_review: "/pending",
    blocked: "/blocked",
    loading: "/loading",
  };

  const pathMappingReverse: Record<string, string> = {
    "/": "dashboard",
    "/chat": "chat",
    "/pricing": "pricing",
    "/auth": "auth",
    "/payment": "payment",
    "/admin": "admin",
    "/workspace": "workspace",
    "/affiliate": "affiliate",
    "/widget": "widget",
    "/pending": "pending_review",
    "/blocked": "blocked",
    "/loading": "loading",
  };

  // 1. URL as Single Source of Truth for view state updates
  useEffect(() => {
    const targetView = location.pathname.startsWith("/pricing/")
      ? "pricing"
      : pathMappingReverse[location.pathname];
    if (targetView && targetView !== useAppStore.getState().view) {
      isNavigatingRef.current = true;
      useAppStore.setState({ view: targetView as any });
      setTimeout(() => { isNavigatingRef.current = false; }, 50);
    }
  }, [location.pathname]);

  // 2. React to Store view changes (only if it didn't originate from URL change)
  useEffect(() => {
    if (
      isNavigatingRef.current ||
      !isAuthReady ||
      view === "loading" ||
      location.pathname.startsWith("/client/") ||
      location.pathname.startsWith("/pricing") ||
      location.pathname === "/jarvis" ||
      location.pathname === "/planet" ||
      location.pathname === "/affiliate" ||
      location.pathname === "/command-center" ||
      (view === "pricing" && (location.pathname === "/auth" || location.pathname === "/admin" || location.pathname === "/chat"))
    ) {
      return;
    }
    const targetPath = pathMapping[view];
    if (targetPath && targetPath !== location.pathname) {
      navigate(targetPath, { replace: view === "dashboard" });
    }
  }, [view, navigate, location.pathname]);

  const navigateToView = (newView: any) => {
    const targetPath = pathMapping[newView];
    if (targetPath) {
      navigate(targetPath);
    }
    useAppStore.setState({ view: newView });
  };

  const handleChatNavigation = (section: string) => {
    if (section === "vault") {
      setDashboardAction("open_vault");
      navigateToView("dashboard");
    } else if (section === "affiliate") {
      navigateToView("affiliate");
    } else if (section === "pricing") {
      handleUpgradeRequest();
    } else if (section === "nexus") {
      setDashboardAction("open_nexus");
      navigateToView("dashboard");
    } else if (section === "workspace") {
      navigateToView("workspace");
    } else if (section === "admin") {
      navigateToView("admin");
    }
  };

  const userEmailLower = (user?.email || "").toLowerCase();
  const isAdminUser = user
    ? isMasterAdminEmail(userEmailLower) ||
      (user.tier === "sovereign" && user.name.includes("تيتو"))
    : false;
  const adminInUserMode = typeof window !== "undefined" && sessionStorage.getItem("t2_admin_user_mode") === "1";

  const userTierLower = String(user?.tier || "").toLowerCase();
  const isPaidClientUser = Boolean(
    user &&
      !isAdminUser &&
      (user as any).isTrial !== true &&
      (user as any).subscriptionStatus !== "trial" &&
      ((user as any).isPaid === true ||
        (user as any).subscriptionStatus === "active" ||
        (user.status === "active" &&
          userTierLower !== "" &&
          !["free", "trial", "guest", "pending", "lite"].includes(userTierLower)))
  );
  const resolvedHomePersona: "visitor" | "trial" | "client" | "tito" | undefined =
    isAdminUser && !adminInUserMode
      ? "tito"
      : isPaidClientUser
      ? "client"
      : user
      ? "trial"
      : undefined;

  const handleJarvisRouteNavigate = (section: string) => {
    const s = String(section || "").trim();
    if (!s) return;
    if (s.startsWith("/")) {
      navigate(s);
      return;
    }
    if (s === "pricing") {
      navigate(user ? "/pricing?upgrade=1" : "/pricing");
    } else if (s === "auth") {
      navigate("/auth");
    } else if (s === "admin") {
      navigate("/admin");
    } else if (s === "planet") {
      navigate("/planet");
    } else if (s === "command-center") {
      navigate("/planet");
    } else if (s === "chat") {
      navigate("/chat");
    } else if (s === "dashboard") {
      navigate("/planet");
    } else {
      handleChatNavigation(s);
    }
  };

  return (
    <Suspense fallback={
      <div className="fixed inset-0 bg-transparent flex flex-col items-center justify-center text-white font-['Cairo']">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-purple-600 blur-[100px] opacity-20 animate-pulse"></div>
          <div className="relative z-10 p-6 rounded-full border border-white/10 bg-white/5 backdrop-blur-md">
            <Loader2 className="w-16 h-16 text-purple-500 animate-spin" />
          </div>
        </div>
      </div>
    }>
      <Routes>
      <Route path="/client/:slug" element={<ClientPortalRoute />} />
      <Route
        path="/loading"
        element={
          <div className="fixed inset-0 bg-transparent flex flex-col items-center justify-center text-white font-['Cairo']">
            <div className="relative mb-8">
              <div className="absolute inset-0 bg-purple-600 blur-[100px] opacity-20 animate-pulse"></div>
              <div className="relative z-10 p-6 rounded-full border border-white/10 bg-white/5 backdrop-blur-md">
                <Fingerprint className="w-16 h-16 text-purple-500 animate-pulse" />
              </div>
            </div>
            <h1 className="text-2xl font-black text-white/90 tracking-tighter mb-2">
              جاري استعادة الاتصال...
            </h1>
          </div>
        }
      />

      <Route
        path="/"
        element={
          user && isAppLocked && !isGuestOrTrialProfile(user) ? (
            <SecurityGate
              user={user}
              onUnlock={() => setIsAppLocked(false)}
              onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
            />
          ) : (
            <JarvisBattleStationModal
              isOpen={true}
              isHomePage={true}
              initialPersona={resolvedHomePersona}
              onClose={() => navigate(isAdminUser && !adminInUserMode ? "/admin" : user ? "/pricing?upgrade=1" : "/pricing")}
              onNavigateTo={handleJarvisRouteNavigate}
            />
          )
        }
      />

      <Route
        path="/planet"
        element={
          <GuestSafeRoute user={user}>
            {(effectiveUser) =>
              isAppLocked && !isGuestOrTrialProfile(effectiveUser) ? (
                <SecurityGate
                  user={effectiveUser}
                  onUnlock={() => setIsAppLocked(false)}
                  onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
                />
              ) : (
                <Dashboard
                  user={effectiveUser}
                  initialAction={dashboardAction}
                  onClearAction={() => setDashboardAction(null)}
                  onOpenChat={() => navigateToView("chat")}
                  onOpenJarvis={() => navigate("/")}
                  onOpenAffiliate={() => navigate("/affiliate")}
                  onUpgrade={handleUpgradeRequest}
                  onStartAffiliate={handleStartAffiliate}
                  onOpenWorkspace={() => navigateToView("workspace")}
                  onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
                />
              )
            }
          </GuestSafeRoute>
        }
      />

      <Route
        path="/command-center"
        element={
          <GuestSafeRoute user={user}>
            {(effectiveUser) =>
              isAppLocked && !isGuestOrTrialProfile(effectiveUser) ? (
                <SecurityGate
                  user={effectiveUser}
                  onUnlock={() => setIsAppLocked(false)}
                  onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
                />
              ) : (
                <Dashboard
                  user={effectiveUser}
                  initialAction={dashboardAction}
                  onClearAction={() => setDashboardAction(null)}
                  onOpenChat={() => navigateToView("chat")}
                  onOpenJarvis={() => navigate("/")}
                  onOpenAffiliate={() => navigate("/affiliate")}
                  onUpgrade={handleUpgradeRequest}
                  onStartAffiliate={handleStartAffiliate}
                  onOpenWorkspace={() => navigateToView("workspace")}
                  onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
                />
              )
            }
          </GuestSafeRoute>
        }
      />

      <Route
        path="/chat"
        element={
          !isAuthReady ? (
            <div className="fixed inset-0 bg-transparent flex flex-col items-center justify-center text-white font-['Cairo']">
              <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />
            </div>
          ) : (
            <GuestSafeRoute user={user} syncToStore={true}>
              {(effectiveUser) =>
                isAppLocked && !isGuestOrTrialProfile(effectiveUser) ? (
                  <SecurityGate
                    user={effectiveUser}
                    onUnlock={() => setIsAppLocked(false)}
                    onLogout={isAdminUser ? () => navigateToView("admin") : handleLogout}
                  />
                ) : (
                  <div className="fixed inset-0 bg-transparent text-white font-['Cairo'] overflow-hidden">
                    <ChatInterface
                      onBack={() => navigateToView("dashboard")}
                      onNavigateTo={handleChatNavigation}
                    />
                  </div>
                )
              }
            </GuestSafeRoute>
          )
        }
      />

      <Route
        path="/pricing"
        element={
          <Pricing
            onSelectPlan={(plan, cycle) => {
              setSelectedPlan(plan);
              if (cycle) setBillingCycle(cycle);
              setIsAffiliateRegistration(false);
              navigate(`/payment?plan=${encodeURIComponent(plan)}&cycle=${encodeURIComponent(cycle || 'monthly')}`);
            }}
            onTrialStart={() => {
              navigate("/?persona=visitor&startTrial=1");
            }}
            onAffiliateStart={() => {
              setIsAffiliateRegistration(true);
              setAuthDefaultTab("register");
              navigateToView("auth");
            }}
            onLoginClick={() => {
              setIsAffiliateRegistration(false);
              setAuthDefaultTab("login");
              navigateToView("auth");
            }}
            onBackToJarvis={() => navigate("/")}
          />
        }
      />
      <Route
        path="/pricing/:sector"
        element={
          <Pricing
            onSelectPlan={(plan, cycle) => {
              setSelectedPlan(plan);
              if (cycle) setBillingCycle(cycle);
              setIsAffiliateRegistration(false);
              navigate(`/payment?plan=${encodeURIComponent(plan)}&cycle=${encodeURIComponent(cycle || 'monthly')}`);
            }}
            onTrialStart={() => {
              navigate("/?persona=visitor&startTrial=1");
            }}
            onAffiliateStart={() => {
              setIsAffiliateRegistration(true);
              setAuthDefaultTab("register");
              navigateToView("auth");
            }}
            onLoginClick={() => {
              setIsAffiliateRegistration(false);
              setAuthDefaultTab("login");
              navigateToView("auth");
            }}
            onBackToJarvis={() => navigate("/")}
          />
        }
      />

      <Route
        path="/jarvis"
        element={
          <JarvisBattleStationModal
            isOpen={true}
            isHomePage={false}
            initialPersona={resolvedHomePersona}
            onClose={() => navigate(user ? "/pricing?upgrade=1" : "/pricing")}
            onNavigateTo={handleJarvisRouteNavigate}
          />
        }
      />

      <Route
        path="/wall"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[#03060e]" />}>
            <CommandWallTL />
          </Suspense>
        }
      />
      <Route
        path="/command-wall"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[#03060e]" />}>
            <CommandWallTL />
          </Suspense>
        }
      />
      <Route
        path="/wall-matrix"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[#03060e]" />}>
            <CommandWallMatrix />
          </Suspense>
        }
      />
      <Route
        path="/wall-quad"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[#03060e]" />}>
            <CommandWallMatrix />
          </Suspense>
        }
      />

      <Route
        path="/auth"
        element={
          <Auth
            selectedPlan={selectedPlan}
            defaultTab={authDefaultTab}
            isAffiliateRegistration={isAffiliateRegistration}
            billingCycle={billingCycle}
            onAuthSuccess={handleAuthSuccess}
            onAdminLogin={handleAdminLogin}
            onBack={() => navigateToView("pricing")}
          />
        }
      />

      <Route
        path="/payment"
        element={
          <Payment
            planId={selectedPlan}
            billingCycle={billingCycle}
            brandId={(user as any)?.linkedBrandId || (user as any)?.id || user?.email}
            brandName={user?.name}
            onSuccess={async (proof, finalCycle) => {
              if (user && user.email !== "GUEST") {
                const updatedUser = {
                  ...user,
                  paymentProof: proof,
                  status: "pending" as const,
                  subscriptionCycle: finalCycle,
                };
                try {
                  await shadowDB.saveProfile(updatedUser);
                  setUser(updatedUser);
                } catch (e) {
                  console.error(e);
                }
              }
            }}
            onBack={() => navigate("/pricing")}
          />
        }
      />

      <Route
        path="/checkout"
        element={
          <Payment
            planId={selectedPlan}
            billingCycle={billingCycle}
            brandId={(user as any)?.linkedBrandId || (user as any)?.id || user?.email}
            brandName={user?.name}
            onBack={() => navigate("/pricing")}
          />
        }
      />

      <Route
        path="/admin"
        element={
          !isAuthReady && !user ? (
            <div className="fixed inset-0 bg-transparent flex flex-col items-center justify-center text-white font-['Cairo']">
              <Loader2 className="w-12 h-12 text-amber-400 animate-spin" />
            </div>
          ) : !user || !isAdminUser ? (
            <Navigate to="/auth?next=/admin" replace />
          ) : (
            <AdminDashboard
              onLogout={handleLogout}
              onSwitchToUserMode={() => {
                try { sessionStorage.setItem("t2_admin_user_mode", "1"); } catch {}
                navigateToView("dashboard");
              }}
              onNavigateTo={(v) => {
                try { sessionStorage.removeItem("t2_admin_user_mode"); } catch {}
                navigateToView(v);
              }}
            />
          )
        }
      />

      <Route
        path="/workspace"
        element={
          user ? (
            <WorkspaceExplorer
              userId={user.email}
              onItemSelect={(item) => console.log("Selected item:", item)}
              onBack={() => navigateToView("dashboard")}
            />
          ) : (
            <Navigate to="/pricing" replace />
          )
        }
      />

      <Route
        path="/affiliate"
        element={
          <GuestSafeRoute user={user}>
            {(effectiveUser) => (
              <AffiliateDashboard
                user={effectiveUser}
                onBack={() => navigateToView("dashboard")}
                onUpdateUser={setUser}
              />
            )}
          </GuestSafeRoute>
        }
      />

      <Route
        path="/widget"
        element={
          user ? (
            <AssistantWidget
              user={user}
              onOpenApp={() => (window.location.search = "")}
            />
          ) : (
            <Navigate to="/pricing" replace />
          )
        }
      />

      <Route
        path="/pending"
        element={
          <div className="fixed inset-0 bg-transparent flex items-center justify-center p-6 font-['Cairo'] text-white">
            <div className="max-w-md w-full glass p-10 rounded-[40px] border border-amber-500/20 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-amber-500/5 animate-pulse"></div>
              <div className="relative z-10">
                <div className="w-20 h-20 mx-auto bg-amber-500/10 rounded-full flex items-center justify-center mb-6 border border-amber-500/20 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
                  <Clock className="w-10 h-10 text-amber-500 animate-pulse" />
                </div>
                <h2 className="text-2xl font-black mb-3 text-white">جاري المراجعة</h2>
                <p className="text-white/50 text-sm mb-8 leading-relaxed">
                  طلبك وصل للعمليات. <br />
                  يتم الآن مراجعة إيصال الدفع وتفعيل حسابك.
                  <span className="block mt-2 text-amber-400 font-bold text-xs">
                    متوسط وقت الانتظار: 10 دقائق
                  </span>
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={checkStatusManual}
                    disabled={isCheckingStatus}
                    className="w-full py-4 bg-white text-black rounded-2xl font-black text-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {isCheckingStatus ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    تحديث الحالة الآن
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full py-4 bg-white/5 hover:bg-white/10 text-white/50 hover:text-white rounded-2xl font-bold text-xs transition-all flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" /> خروج مؤقت
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      />

      <Route
        path="/blocked"
        element={
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center text-center p-8 text-white font-['Cairo']">
            <div>
              <ShieldCheck className="w-16 h-16 text-red-500 mx-auto mb-6" />
              <h1 className="text-3xl font-black mb-2">الحساب معلق</h1>
              <button
                onClick={() => navigateToView("pricing")}
                className="mt-8 px-6 py-3 bg-white/10 rounded-xl"
              >
                عودة
              </button>
            </div>
          </div>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
};
