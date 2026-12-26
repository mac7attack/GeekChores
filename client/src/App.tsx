import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar, type NavTab } from './components/Navbar';
import { SetupPage } from './pages/SetupPage';
import { FamilyCodePage } from './pages/FamilyCodePage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ShopPage } from './pages/ShopPage';
import { AvatarStudioPage } from './pages/AvatarStudioPage';
import { QuestsPage } from './pages/QuestsPage';
import { AllowancePage } from './pages/AllowancePage';
import { ArcadePage } from './pages/ArcadePage';
import { ForgePage } from './pages/ForgePage';
import { CommandCenterPage } from './pages/CommandCenterPage';

function AppShell() {
  const { loading, initialized, user, needsFamilyCode } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('missions');

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sky-300">
        Initializing GeekChores Starfarer HUD...
      </div>
    );
  }

  if (!initialized) {
    return <SetupPage />;
  }

  if (!user) {
    return needsFamilyCode ? <FamilyCodePage /> : <LoginPage />;
  }

  const isManager = user.role === 'admin' || user.role === 'adult';
  const safeTab: NavTab =
    !isManager && (activeTab === 'approvals' || activeTab === 'command')
      ? 'missions'
      : activeTab;

  return (
    <div className="min-h-screen pb-12">
      <Navbar activeTab={safeTab} onSelectTab={setActiveTab} />
      <main>
        {safeTab === 'missions' && <DashboardPage onNavigate={setActiveTab} />}
        {safeTab === 'approvals' && isManager && <ApprovalsPage />}
        {safeTab === 'shop' && <ShopPage onNavigate={setActiveTab} />}
        {safeTab === 'avatar' && <AvatarStudioPage />}
        {safeTab === 'quests' && <QuestsPage />}
        {safeTab === 'allowance' && <AllowancePage />}
        {safeTab === 'arcade' && <ArcadePage onNavigate={setActiveTab} />}
        {safeTab === 'forge' && <ForgePage onNavigate={setActiveTab} />}
        {safeTab === 'command' && isManager && <CommandCenterPage />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
