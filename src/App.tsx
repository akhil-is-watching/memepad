import React, { useMemo, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { clusterApiUrl } from '@solana/web3.js';
import { Header } from '@/components/Header';
import { HeroSection } from '@/components/HeroSection';
import { TokenGrid } from '@/components/TokenGrid';
import { LaunchForm } from '@/components/LaunchForm';

import '@solana/wallet-adapter-react-ui/styles.css';

const Home = () => {
  const [isLaunchFormOpen, setIsLaunchFormOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Header onLaunchClick={() => setIsLaunchFormOpen(true)} />
      <main>
        <HeroSection onLaunchClick={() => setIsLaunchFormOpen(true)} />
        <TokenGrid />
      </main>
      <LaunchForm 
        open={isLaunchFormOpen} 
        onOpenChange={setIsLaunchFormOpen} 
      />
    </div>
  );
};

const App = () => {
  const network = WalletAdapterNetwork.Devnet;
  const endpoint = useMemo(() => clusterApiUrl(network), [network]);
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <Routes>
            <Route path="/" element={<Home />} />
          </Routes>
          <Toaster />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};

export default App;
