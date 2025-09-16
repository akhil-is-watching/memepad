import React from 'react';
import { Button } from '@/components/ui/button';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { Rocket, Plus } from 'lucide-react';

interface HeaderProps {
  onLaunchClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onLaunchClick }) => {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-2">
            <Rocket className="h-8 w-8 text-primary animate-float" />
            <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              MemeBoost
            </h1>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <Button 
            onClick={onLaunchClick}
            className="bg-gradient-primary hover:opacity-90 shadow-glow"
          >
            <Plus className="h-4 w-4 mr-2" />
            Launch Token
          </Button>
          <WalletMultiButton style={{
            backgroundColor: 'hsl(var(--accent))',
            borderRadius: '12px',
            height: '40px',
          }} />
        </div>
      </div>
    </header>
  );
};
