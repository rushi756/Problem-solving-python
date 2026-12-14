import React from 'react';
import { Layout } from './components/Layout';
import { SkillSwapProvider, useSkillSwap } from './context/SkillSwapContext';
import { OverviewView } from './modules/OverviewView';
import { SkillMarketplaceView } from './modules/SkillMarketplaceView';
import { CreditWalletView } from './modules/CreditWalletView';
import { SessionBookingView } from './modules/SessionBookingView';
import { MySessionsView } from './modules/MySessionsView';
import { MentorDeskView } from './modules/MentorDeskView';

const ActiveSectionRouter: React.FC = () => {
  const { activeSection } = useSkillSwap();

  switch (activeSection) {
    case 'overview':
      return <OverviewView />;
    case 'marketplace':
      return <SkillMarketplaceView />;
    case 'wallet':
      return <CreditWalletView />;
    case 'booking':
      return <SessionBookingView />;
    case 'sessions':
      return <MySessionsView />;
    case 'mentor':
      return <MentorDeskView />;
    default:
      return <OverviewView />;
  }
};

export const App: React.FC = () => {
  return (
    <SkillSwapProvider>
      <Layout>
        <ActiveSectionRouter />
      </Layout>
    </SkillSwapProvider>
  );
};

export default App;
