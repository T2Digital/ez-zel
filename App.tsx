import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AppRoutes } from "./components/AppRoutes";
import { NotificationManager } from "./components/NotificationManager";
import { AudioUnlocker } from "./components/AudioUnlocker";
import LiveTickers from "./components/LiveTickers";
import InstallPrompt from "./components/InstallPrompt";
const FloatingShadowAvatar = React.lazy(() => import("./components/FloatingShadowAvatar").then(m => ({ default: m.FloatingShadowAvatar })));
import SpaceCanvas from "./components/SpaceCanvas";
import { ZeroMistakeGuardrailModal } from "./components/ZeroMistakeGuardrailModal";
import { useAppStore, clearAllClientSessionStorage } from "./services/store";
import { shadowDB } from "./services/dbService";
import { isMasterAdminEmail } from "./services/adminIdentity";
import { setupBackgroundProcessing } from "./services/backgroundTaskService";
import { App as CapacitorApp } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";

const App: React.FC = () => {
  const { user, view, setIsAuthReady, checkSession } = useAppStore();
  const location = useLocation();

  useEffect(() => {
    const unsub = shadowDB.onAuthStateChanged((firebaseUser) => {
      setIsAuthReady(true);
      const lastEmail = localStorage.getItem("shadow_last_user");

      // Only keep sovereign master admin local session when Firebase user is absent; clear any stale non-admin session cleanly
      if (!firebaseUser) {
        if (lastEmail && isMasterAdminEmail(lastEmail) && localStorage.getItem("t2os_admin_token")) {
          console.info("[Auth Sync] Operating with persistent local sovereign session for:", lastEmail);
          return;
        }
        if (lastEmail && lastEmail !== "GUEST") {
          clearAllClientSessionStorage(true);
          useAppStore.setState({ user: null });
        }
        return;
      }

      if (firebaseUser && firebaseUser.email && (!lastEmail || lastEmail !== firebaseUser.email.toLowerCase())) {
        console.log("[Auth Sync] Cloud identity verified. Restoring session without interrupting active view...");
        if (!isMasterAdminEmail(firebaseUser.email) && lastEmail && lastEmail !== firebaseUser.email.toLowerCase()) {
          clearAllClientSessionStorage(false);
        }
        localStorage.setItem("shadow_last_user", firebaseUser.email.toLowerCase());
        shadowDB.downloadUserCloudData(firebaseUser.email).then(() => {
          if (!useAppStore.getState().user) {
            checkSession();
          }
        });
      }
    });

    CapacitorApp.addListener("appStateChange", ({ isActive }) => {
      console.log("App state changed. Is active?", isActive);
    });

    LocalNotifications.requestPermissions()
      .then((result) => console.log("Local Notifications Permission:", result.display))
      .catch(() => {});

    setupBackgroundProcessing();
    
    // Initialize Proactive Wakeup and Morning Briefing routine
    import('./services/proactiveWakeupService').then(m => m.proactiveWakeupService.init()).catch(() => {});

    return () => {
      unsub();
      CapacitorApp.removeAllListeners();
    };
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("mode") === "widget") {
      const guestUserStr = localStorage.getItem("shadow_guest_active");
      const lastUser = localStorage.getItem("shadow_last_user");
      if (guestUserStr || (lastUser && lastUser !== "GUEST")) {
        useAppStore.setState({ view: "widget" });
        return;
      }
    }
    checkSession();
  }, []);

  const isWallRoute =
    location.pathname === '/wall' ||
    location.pathname === '/command-wall' ||
    location.pathname === '/wall-matrix' ||
    location.pathname === '/wall-quad';

  return (
    <>
      <AudioUnlocker />
      <NotificationManager />

      {!isWallRoute && (
        <SpaceCanvas
          interactive={true}
          showEarth={location.pathname !== '/auth'}
          cleanAmbient={location.pathname === '/auth'}
        />
      )}
      <div className="relative z-10 h-full w-full pointer-events-none">
        <div className="pointer-events-auto h-full w-full">
          {!isWallRoute && (
            <>
              <LiveTickers />
              <InstallPrompt />
            </>
          )}
          <AppRoutes />
        </div>
      </div>
      
      {/* Floating Maestro Avatar */}
      {!(
        view === 'chat' ||
        location.pathname === '/' ||
        location.pathname === '/jarvis' ||
        isWallRoute ||
        location.pathname === '/chat' ||
        location.pathname.startsWith('/chat/') ||
        location.pathname.startsWith('/admin') ||
        location.pathname === '/pricing' ||
        location.pathname.startsWith('/pricing/') ||
        location.pathname.startsWith('/client/')
      ) && (
        <React.Suspense fallback={null}>
          <FloatingShadowAvatar
            user={user}
            onNavigateChat={() => useAppStore.setState({ view: "chat" })}
            hide={false}
          />
        </React.Suspense>
      )}
      <ZeroMistakeGuardrailModal />
    </>
  );
};

export default App;
